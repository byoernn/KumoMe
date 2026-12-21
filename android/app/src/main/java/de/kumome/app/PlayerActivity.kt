package de.kumome.app

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebSettings
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.annotation.OptIn
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.PlayerView

@OptIn(UnstableApi::class)
class PlayerActivity : AppCompatActivity() {

    companion object {
        private const val NEXT_TRIGGER_MS = 25_000L     // Overlay so lange vor Ende zeigen
        private const val PREFETCH_MS = 90_000L         // nächste Folge so früh vorladen
        private const val COUNTDOWN_S = 10
        private const val MEASURE_MS = 8_000L        // so lange adaptiv laden und messen, dann festlegen
        private const val WATCHED_RATIO = 0.9
        private const val INTRO_SKIP_MS = 85_000L

        fun start(ctx: Context, id: String, ep: Int, lang: String, fromStart: Boolean = false) {
            ctx.startActivity(Intent(ctx, PlayerActivity::class.java)
                .putExtra("id", id).putExtra("ep", ep).putExtra("lang", lang).putExtra("fromStart", fromStart))
        }
    }

    private lateinit var history: History
    private lateinit var resolver: StreamResolver
    private lateinit var player: ExoPlayer
    private lateinit var playerView: PlayerView
    private lateinit var titleView: TextView
    private lateinit var topBar: LinearLayout
    private lateinit var statusBox: LinearLayout
    private lateinit var statusText: TextView
    private lateinit var statusSpinner: ProgressBar
    private lateinit var statusButton: Button
    private lateinit var statusButton2: Button
    private lateinit var nextBox: LinearLayout
    private lateinit var nextTitle: TextView
    private lateinit var nextCount: TextView
    private lateinit var nextPlay: Button

    private val main = Handler(Looper.getMainLooper())
    private lateinit var id: String
    private var ep = 1
    private lateinit var lang: String
    private var title = ""
    private var hasNext = false
    private var prefetched: StreamResolver.Result? = null
    private var prefetching = false
    private var nextDismissed = false
    private var countdown = 0
    private var autoBookmark = true
    private var fromStart = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }

        history = History(this)
        resolver = StreamResolver(this)
        autoBookmark = getSharedPreferences("settings", MODE_PRIVATE).getBoolean("autoBookmark", true)
        id = intent.getStringExtra("id") ?: return finish()
        ep = intent.getIntExtra("ep", 1)
        lang = intent.getStringExtra("lang") ?: "gersub"
        fromStart = intent.getBooleanExtra("fromStart", false)

        buildUi()
        // Großer Puffer: nach einem Hänger erst weiter, wenn 15 s geladen sind
        // (Standard sind 5 s – das gab das „5 s laufen, wieder laden“-Muster).
        val loadControl = androidx.media3.exoplayer.DefaultLoadControl.Builder()
            .setBufferDurationsMs(60_000, 180_000, 5_000, 15_000)
            .setPrioritizeTimeOverSizeThresholds(true)
            .build()
        val prefs = getSharedPreferences("settings", MODE_PRIVATE)
        // Startschätzung = zuletzt gemessene Geschwindigkeit, damit nicht in Minimalqualität begonnen wird
        bandwidth = androidx.media3.exoplayer.upstream.DefaultBandwidthMeter.Builder(this)
            .setInitialBitrateEstimate(prefs.getLong("bandwidth", 3_000_000L)).build()
        quality = prefs.getString("quality", "auto") ?: "auto"
        updateQualityBtn()
        player = ExoPlayer.Builder(this).setLoadControl(loadControl).setBandwidthMeter(bandwidth).build()
        player.pauseAtEndOfMediaItems = true
        playerView.player = player
        player.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(state: Int) {
                if (state == Player.STATE_BUFFERING && player.currentPosition > 1000 &&
                    android.os.SystemClock.elapsedRealtime() - lastJump > 3000) { rebuffers++; onRebuffer() }
                if (state == Player.STATE_ENDED) onEpisodeEnded()
                if (state == Player.STATE_BUFFERING) { main.removeCallbacks(loadTick); main.postDelayed(loadTick, if (firstFrame) 800 else 0) }
                if (state == Player.STATE_READY && !introRunning) loadBox.visibility = View.GONE
                if (state == Player.STATE_READY) hideTransition()
                plog("state=" + when (state) { 1 -> "idle"; 2 -> "buffering"; 3 -> "ready"; else -> "ended" } +
                    " pos=${player.currentPosition / 1000}s gepuffert=${player.bufferedPosition / 1000}s dauer=${player.duration / 1000}s rebuffers=$rebuffers")
            }
            override fun onPlayWhenReadyChanged(pwr: Boolean, reason: Int) {
                if (!pwr && reason == Player.PLAY_WHEN_READY_CHANGE_REASON_END_OF_MEDIA_ITEM) onEpisodeEnded()
            }
            override fun onRenderedFirstFrame() { firstFrame = true; if (!introRunning) loadBox.visibility = View.GONE; hideTransition() }
            override fun onPositionDiscontinuity(o: Player.PositionInfo, n: Player.PositionInfo, reason: Int) {
                if (reason == Player.DISCONTINUITY_REASON_SEEK) lastJump = android.os.SystemClock.elapsedRealtime()
            }
            override fun onTracksChanged(tracks: androidx.media3.common.Tracks) {
                if (!qualityLocked) planQuality(tracks)
                player.videoFormat?.let { plog("video ${it.width}x${it.height} bitrate=${it.bitrate} codecs=${it.codecs} mime=${it.sampleMimeType}") }
            }
            override fun onPlayerError(error: PlaybackException) {
                plog("FEHLER ${error.errorCodeName}: ${error.message} / ${error.cause}")
                val r = current
                if (r?.fallback != null) {
                    plog("wechsle auf Ersatz-MP4 ${r.fallback.take(120)}")
                    val pos = player.currentPosition
                    play(r.copy(mp4 = r.fallback, fallback = null)); if (pos > 0) player.seekTo(pos)
                    return
                }
                showStatus("Wiedergabefehler: ${error.errorCodeName}", spinner = false,
                    button = "Auf proxer.me öffnen ↗") { openInBrowser() }
            }
        })
        loadEpisode()
        main.post(ticker)
    }

    private var rebuffers = 0
    private fun plog(msg: String) = DiagLog.log("player $msg")

    // ------------------------------------------------------------------ Laden
    private fun loadEpisode(result: StreamResolver.Result? = null) {
        hideNext(); nextDismissed = false; prefetched = null; prefetching = false
        titleView.text = if (title.isNotEmpty()) "$title · Folge $ep" else "Folge $ep"
        if (result != null) { play(result); return }
        StreamCache.take(StreamCache.key(id, ep, lang))?.let { cached ->
            DiagLog.log("player vorgeladener Stream für Folge $ep verwendet")
            play(cached)
            // Lesezeichen wie gewohnt setzen – nur die Proxer-Seite, ohne erneute Stream-Suche
            if (autoBookmark) { val e = ep; resolver.resolve(id, ep, lang, true, bookmarkOnly = true) { r ->
                if (e == ep && r.bookmark.startsWith("clicked")) Toast.makeText(this, "Lesezeichen: Folge $ep", Toast.LENGTH_SHORT).show()
            } }
            return
        }
        if (introPending && animationsOn()) {
            // Erst Ladebalken vor geschlossenem Vorhang, dann (sobald der Stream gefunden ist) die Animation
            shownPct = 0; resolveStart = android.os.SystemClock.elapsedRealtime()
            loadBox.setBackgroundColor(Color.BLACK); loadBox.alpha = 1f; loadBox.visibility = View.VISIBLE
            posterView.setImageDrawable(null)
            intro.showStage()
            main.removeCallbacks(resolveTick); main.post(resolveTick)
        } else showStatus("Lade Folge $ep …", spinner = true)
        resolver.resolve(id, ep, lang, autoBookmark) { play(it) }
    }

    private fun buildSource(r: StreamResolver.Result, epNo: Int): androidx.media3.exoplayer.source.MediaSource {
        val mp4 = r.mp4!!
        val cookies = CookieManager.getInstance().getCookie(mp4)
        val headers = mutableMapOf("Referer" to r.referer, "Origin" to r.referer.trimEnd('/'))
        if (!cookies.isNullOrEmpty()) headers["Cookie"] = cookies
        plog("quelle=${mp4.take(200)} referer=${r.referer} cookies=${!cookies.isNullOrEmpty()}")
        val http = DefaultHttpDataSource.Factory()
            .setConnectTimeoutMs(20_000).setReadTimeoutMs(30_000)
            .setUserAgent(Ua.desktop(this))
            .setTransferListener(object : androidx.media3.datasource.TransferListener {
                private var t0 = 0L; private var bytes = 0L
                override fun onTransferInitializing(s: androidx.media3.datasource.DataSource, d: androidx.media3.datasource.DataSpec, n: Boolean) {}
                override fun onTransferStart(s: androidx.media3.datasource.DataSource, d: androidx.media3.datasource.DataSpec, n: Boolean) {
                    t0 = android.os.SystemClock.elapsedRealtime(); bytes = 0
                    plog("http öffne ${d.uri.lastPathSegment?.take(40)} ab ${d.position / 1024} KB")
                }
                override fun onBytesTransferred(s: androidx.media3.datasource.DataSource, d: androidx.media3.datasource.DataSpec, n: Boolean, b: Int) { bytes += b }
                override fun onTransferEnd(s: androidx.media3.datasource.DataSource, d: androidx.media3.datasource.DataSpec, n: Boolean) {
                    val ms = (android.os.SystemClock.elapsedRealtime() - t0).coerceAtLeast(1)
                    plog("http ende ${bytes / 1024} KB in ${ms / 1000.0}s = ${bytes * 8 / ms} kbit/s")
                    if (bytes > 150_000) synchronized(samples) { samples.add(bytes * 8000 / ms); if (samples.size > 12) samples.removeAt(0) }
                }
            })
            .setAllowCrossProtocolRedirects(true)
            .setDefaultRequestProperties(headers)
        val item = MediaItem.Builder().setUri(Uri.parse(mp4))
            .apply { if (mp4.contains(".m3u8", true)) setMimeType(androidx.media3.common.MimeTypes.APPLICATION_M3U8) }
            .setMediaMetadata(MediaMetadata.Builder().setTitle("$title · Folge $epNo").build()).build()
        return DefaultMediaSourceFactory(http).createMediaSource(item)
    }

    // ------------------------------------------------------------------ Nächste Folge vorladen
    private var queued: StreamResolver.Result? = null

    /** Ist die aktuelle Folge komplett geladen, hängt die nächste schon an und lädt im Hintergrund. */
    private fun maybeQueueNext() {
        val pre = prefetched ?: return
        if (queued != null || nextDismissed || player.duration <= 0 || player.mediaItemCount != 1) return
        if (player.bufferedPosition < player.duration - 2_000) return
        plog("aktuelle Folge komplett geladen → lade Folge ${ep + 1} vor")
        player.addMediaSource(buildSource(pre, ep + 1))
        queued = pre
    }

    private var current: StreamResolver.Result? = null

    // ------------------------------------------------------------------ Qualität
    // Statt ständig zwischen HLS-Qualitäten zu springen: kurz messen, dann eine Stufe festhalten.
    // Lieber kurz nachladen als ein verpixeltes Bild.
    private lateinit var bandwidth: androidx.media3.exoplayer.upstream.DefaultBandwidthMeter
    private lateinit var qualityBtn: Button
    private var quality = "auto"            // auto | 1080 | 720 | 480
    private var qualityLocked = false
    private var qualityLabel = ""
    private var measureScheduled = false
    private val samples = mutableListOf<Long>()     // Durchsatz einzelner Segmente (bit/s)
    private var lastJump = 0L
    private val rebufferTimes = ArrayDeque<Long>()

    /** Vorsichtige Messung: unteres Drittel der letzten Segment-Downloads statt Spitzenwerten. */
    private fun measured(): Long {
        val list = synchronized(samples) { samples.sorted() }
        if (list.size < 3) return bandwidth.bitrateEstimate
        return list[list.size / 3]
    }

    /** Mehrfaches Nachladen in kurzer Zeit → eine Stufe runter, aber nie unter 720p. Nie wieder hoch. */
    private fun onRebuffer() {
        if (!qualityLocked || quality != "auto") return
        val now = android.os.SystemClock.elapsedRealtime()
        rebufferTimes.addLast(now)
        while (rebufferTimes.isNotEmpty() && now - rebufferTimes.first() > 120_000) rebufferTimes.removeFirst()
        if (rebufferTimes.size < 2) return
        val g = videoGroup(player.currentTracks) ?: return
        val tg = g.mediaTrackGroup
        val cur = qualityLabel.removeSuffix("p").toIntOrNull() ?: return
        val lower = (0 until tg.length).filter { g.isTrackSupported(it) && tg.getFormat(it).height in 720 until cur }
            .maxByOrNull { tg.getFormat(it).height } ?: return
        rebufferTimes.clear()
        qualityLabel = "${tg.getFormat(lower).height}p"
        lastJump = now
        player.trackSelectionParameters = player.trackSelectionParameters.buildUpon()
            .setMinVideoSize(0, tg.getFormat(lower).height).setMaxVideoSize(Int.MAX_VALUE, tg.getFormat(lower).height).build()
        plog("qualität runter auf $qualityLabel nach 2 Hängern in 2 min (messung ${measured()})")
        updateQualityBtn()
    }

    private fun videoGroup(tracks: androidx.media3.common.Tracks) =
        tracks.groups.firstOrNull { it.type == androidx.media3.common.C.TRACK_TYPE_VIDEO && it.length > 1 }

    private fun planQuality(tracks: androidx.media3.common.Tracks) {
        val g = videoGroup(tracks) ?: return
        if (quality != "auto") { lockQuality(g, null); return }
        if (measureScheduled) return
        measureScheduled = true
        // die ersten Sekunden laden adaptiv und dienen als Messung
        main.postDelayed({ videoGroup(player.currentTracks)?.let { lockQuality(it, measured()) } }, MEASURE_MS)
    }

    private fun lockQuality(g: androidx.media3.common.Tracks.Group, bw: Long?) {
        val tg = g.mediaTrackGroup
        val idx = (0 until tg.length).filter { g.isTrackSupported(it) }.ifEmpty { return }
        fun h(i: Int) = tg.getFormat(i).height
        fun br(i: Int) = tg.getFormat(i).bitrate.takeIf { it > 0 } ?: Int.MAX_VALUE
        val pick = if (bw == null) {
            val max = quality.toIntOrNull() ?: 1080
            idx.filter { h(it) <= max }.maxByOrNull { h(it) } ?: idx.minByOrNull { h(it) }!!
        } else {
            getSharedPreferences("settings", MODE_PRIVATE).edit().putLong("bandwidth", bw).apply()
            val fits = idx.filter { br(it) <= bw * 0.7 }.maxByOrNull { h(it) }
            // Untergrenze 720p (falls vorhanden): darunter lieber kurz warten
            val floor = idx.filter { h(it) >= 720 }.minByOrNull { h(it) }
            listOfNotNull(fits, floor).maxByOrNull { h(it) } ?: idx.maxByOrNull { h(it) }!!
        }
        qualityLocked = true
        lastJump = android.os.SystemClock.elapsedRealtime()
        qualityLabel = "${h(pick)}p"
        player.trackSelectionParameters = player.trackSelectionParameters.buildUpon()
            // Höhe statt Einzelspur festlegen: gilt so auch für die vorgeladene nächste Folge
            .setMinVideoSize(0, h(pick)).setMaxVideoSize(Int.MAX_VALUE, h(pick)).build()
        plog("qualität fest: $qualityLabel (bitrate ${br(pick)}) gemessen=${bw ?: "-"} einstellung=$quality angebot=" +
            idx.joinToString { "${h(it)}p/${br(it) / 1000}k" })
        updateQualityBtn()
    }

    private fun updateQualityBtn() {
        if (!::qualityBtn.isInitialized) return
        qualityBtn.text = if (quality == "auto") "⚙ Auto" + (if (qualityLabel.isNotEmpty()) " · $qualityLabel" else "") else "⚙ ${quality}p"
        qualityBtn.contentDescription = "Qualität: " + qualityBtn.text.removePrefix("⚙ ") + ". Tippen zum Wechseln."
    }

    private fun cycleQuality() {
        val order = listOf("auto", "1080", "720", "480")
        quality = order[(order.indexOf(quality) + 1) % order.size]
        getSharedPreferences("settings", MODE_PRIVATE).edit().putString("quality", quality).apply()
        qualityLocked = false; measureScheduled = false; qualityLabel = ""; lastJump = android.os.SystemClock.elapsedRealtime()
        player.trackSelectionParameters = player.trackSelectionParameters.buildUpon()
            .setMinVideoSize(0, 0).clearVideoSizeConstraints().build()
        if (quality == "auto") {
            // aktuelle Messung direkt nutzen, kein erneutes adaptives Springen
            videoGroup(player.currentTracks)?.let { lockQuality(it, measured()) } ?: updateQualityBtn()
        } else planQuality(player.currentTracks)
    }

    private fun play(r: StreamResolver.Result) {
        current = r
        rebufferTimes.clear()   // gewählte Qualität bleibt für Folgeepisoden bestehen (kein erneutes Springen)
        if (r.title.isNotEmpty()) title = r.title
        titleView.text = "$title · Folge $ep"
        hasNext = r.hasNext
        when {
            r.state == "ok" && r.mp4 != null -> {
                hideStatus()
                firstFrame = false
                if (r.poster != posterUrl || posterView.drawable == null) loadPoster(r.poster, r.referer)
                showLoading()
                rebuffers = 0
                if (queued != null && queued === r && player.mediaItemCount > 1) {
                    // nächste Folge ist schon vorgeladen → nahtlos weiter
                    plog("vorgeladene Folge $ep übernommen")
                    player.seekToNextMediaItem()
                    player.removeMediaItem(0)
                } else player.setMediaSource(buildSource(r, ep))
                queued = null
                val resume = if (fromStart) 0L else history.episodePosition(id, ep, lang)
                fromStart = false
                if (resume > 5_000) {
                    player.seekTo(resume)
                    Toast.makeText(this, "Fortgesetzt bei ${fmt(resume)}", Toast.LENGTH_SHORT).show()
                }
                player.prepare()
                player.playWhenReady = !introRunning
                save()
                if (r.bookmark.startsWith("clicked")) Toast.makeText(this, "Lesezeichen: Folge $ep", Toast.LENGTH_SHORT).show()
                playerView.requestFocus()
            }
            r.state == "ok" && r.providers.isNotEmpty() -> {
                // Proxers Liste der Anbieter: ein Knopf pro Link
                val (name, url) = r.providers.first()
                showStatus(r.message, spinner = false, button = "$name ↗") { openProvider(name, url) }
                r.providers.drop(1).take(5).forEach { (n, u) ->
                    statusBox.addView(btn("$n ↗", false) { openProvider(n, u) }.apply { tag = "link" },
                        LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(10) })
                }
            }
            r.state == "ok" -> showStatus(r.message, spinner = false, button = "Auf proxer.me ansehen ↗") { openInBrowser() }
            r.state == "nostream" && ep > 1 && intent.getIntExtra("ep", 1) != ep ->
                showStatus("Keine weitere Folge gefunden – Staffel zu Ende?", spinner = false, button = "Zurück") { finish() }
            else -> showStatus(r.message.ifEmpty { "Fehler: ${r.state}" }, spinner = false, button = "Auf proxer.me öffnen ↗") { openInBrowser() }
        }
    }

    /** Folge beim offiziellen Anbieter öffnen – in dessen App, sonst im Browser. */
    private fun openProvider(name: String, url: String) {
        val tries = mutableListOf<Intent>()
        // Crunchyroll-App versteht crunchyroll://media/ID (Link enthält media_id)
        Regex("media_id=(\\d+)").find(url)?.let { tries += Intent(Intent.ACTION_VIEW, Uri.parse("crunchyroll://media/${it.groupValues[1]}")) }
        tries += Intent(Intent.ACTION_VIEW, Uri.parse(url))
        for (i in tries) {
            try { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return } catch (_: Exception) {}
        }
        Toast.makeText(this, "Keine App für $name gefunden – bitte $name installieren.", Toast.LENGTH_LONG).show()
    }

    private fun openInBrowser() {
        startActivity(Intent(this, MainActivity::class.java)
            .putExtra("url", "https://proxer.me/watch/$id/$ep/$lang").putExtra("bypass", true)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP))
        finish()
    }

    // ------------------------------------------------------------------ Fortschritt / Auto-Next
    private val ticker = object : Runnable {
        var lastSave = 0L
        override fun run() {
            if (::player.isInitialized && player.duration > 0) {
                val pos = player.currentPosition
                val dur = player.duration
                val left = dur - pos
                if (player.isPlaying && System.currentTimeMillis() - lastSave > 5_000) { lastSave = System.currentTimeMillis(); save() }
                if (hasNext && dur > 120_000) {
                    if (left < PREFETCH_MS && prefetched == null && !prefetching) prefetchNext()
                    maybeQueueNext()
                    if (left < NEXT_TRIGGER_MS && !nextDismissed && nextBox.visibility != View.VISIBLE && player.isPlaying) showNext()
                    if (left > NEXT_TRIGGER_MS + 3_000 && nextBox.visibility == View.VISIBLE) hideNext()
                }
            }
            main.postDelayed(this, 1000)
        }
    }

    private fun save(forceWatched: Boolean = false) {
        if (!::player.isInitialized) return
        val dur = player.duration.coerceAtLeast(0)
        val pos = player.currentPosition.coerceAtLeast(0)
        if (dur <= 0 && !forceWatched) return
        val watched = forceWatched || (dur > 0 && pos.toDouble() / dur >= WATCHED_RATIO)
        history.save(id, title, ep, lang, pos, dur, watched)
    }

    private fun prefetchNext() {
        prefetching = true
        resolver.resolve(id, ep + 1, lang, autoBookmark) { r ->
            prefetching = false
            if (r.state == "ok" && r.mp4 != null) prefetched = r
            else if (r.state == "nostream") hasNext = false
        }
    }

    private fun onEpisodeEnded() {
        save(forceWatched = true)
        if (hasNext && !nextDismissed) { if (nextBox.visibility != View.VISIBLE) showNext() }
        else if (!hasNext) showStatus("Das war die letzte Folge.", spinner = false, button = "Zurück") { finish() }
    }

    private fun goNext() = goTo(ep + 1, markWatched = true)

    private fun goTo(target: Int, markWatched: Boolean) {
        hideNext()
        save(forceWatched = markWatched)
        val pre = if (target == ep + 1) prefetched else null
        if (pre != null && queued === pre) player.pause() else { player.stop(); queued = null }
        showTransition(target)
        ep = target
        resolver.cancel()
        loadEpisode(pre)
    }

    private val countdownTick = object : Runnable {
        override fun run() {
            countdown--
            nextCount.text = "Startet in $countdown s"
            if (countdown <= 0) goNext() else main.postDelayed(this, 1000)
        }
    }

    private fun showNext() {
        countdown = COUNTDOWN_S
        nextTitle.text = "Nächste Folge: ${ep + 1}"
        nextCount.text = "Startet in $countdown s"
        nextBox.visibility = View.VISIBLE
        nextPlay.requestFocus()
        main.removeCallbacks(countdownTick)
        main.postDelayed(countdownTick, 1000)
    }

    private fun hideNext() {
        main.removeCallbacks(countdownTick)
        if (::nextBox.isInitialized) nextBox.visibility = View.GONE
    }

    // ------------------------------------------------------------------ Tasten (Fire-TV-Fernbedienung)
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (introRunning && event.action == KeyEvent.ACTION_DOWN && event.keyCode != KeyEvent.KEYCODE_BACK) { endIntro(); return true }
        if (event.action == KeyEvent.ACTION_DOWN) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_MEDIA_NEXT -> { if (hasNext) goNext(); return true }
                KeyEvent.KEYCODE_MEDIA_PREVIOUS -> if (ep > 1) { goTo(ep - 1, markWatched = false); return true }
                KeyEvent.KEYCODE_BACK -> if (nextBox.visibility == View.VISIBLE) { nextDismissed = true; hideNext(); return true }
                KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER ->
                    if (!playerView.isControllerFullyVisible && nextBox.visibility != View.VISIBLE && statusBox.visibility != View.VISIBLE) {
                        if (player.isPlaying) player.pause() else player.play()
                        playerView.showController(); return true
                    }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    // ------------------------------------------------------------------ Diagnosemodus: Proxers eigener Player
    private fun openProxerTest() {
        player.pause(); save()
        // Player-Download anhalten, sonst teilen sich beide die Leitung und der Vergleich hinkt
        testPos = player.currentPosition; player.stop()
        ProxerTestActivity.start(this, "https://proxer.me/watch/$id/$ep/$lang")
    }

    private var testPos = -1L
    override fun onResume() {
        super.onResume()
        if (testPos >= 0) { player.prepare(); player.seekTo(testPos); testPos = -1 }
    }
    override fun onPause() { super.onPause(); save() }
    override fun onStop() { super.onStop(); save(); player.pause() }
    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        resolver.destroy()
        player.release()
        super.onDestroy()
    }

    // ------------------------------------------------------------------ UI (programmatisch, ohne XML)
    private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()
    private fun bg(color: Int, radius: Int = 10) = GradientDrawable().apply { setColor(color); cornerRadius = dp(radius).toFloat() }
    private fun btn(text: String, primary: Boolean, onClick: () -> Unit) = Button(this).apply {
        this.text = text; isAllCaps = false; isFocusable = true
        setTextColor(if (primary) Color.BLACK else Color.WHITE)
        background = bg(if (primary) Color.WHITE else 0x99606060.toInt(), 6)
        setPadding(dp(16), dp(8), dp(16), dp(8))
        setOnClickListener { onClick() }
        setOnFocusChangeListener { v, f -> v.scaleX = if (f) 1.08f else 1f; v.scaleY = v.scaleX; v.alpha = if (f) 1f else 0.85f }
    }

    private fun buildUi() {
        val root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        playerView = PlayerView(this).apply {
            setShowNextButton(false); setShowPreviousButton(false)
            setShowFastForwardButton(true); setShowRewindButton(true)
            keepScreenOn = true
        }
        root.addView(playerView, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        // Lade-Ansicht über dem Video (unter den Bedienelementen): Vorschaubild + Fortschritt
        loadBox = FrameLayout(this).apply { visibility = View.GONE; setBackgroundColor(Color.BLACK) }
        posterView = android.widget.ImageView(this).apply { scaleType = android.widget.ImageView.ScaleType.FIT_CENTER; alpha = 0f }
        loadBox.addView(posterView, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        loadBox.addView(View(this).apply { setBackgroundColor(0x66000000) }, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        val lb = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL }
        loadText = TextView(this).apply { setTextColor(Color.WHITE); textSize = 15f; gravity = Gravity.CENTER; setShadowLayer(6f, 0f, 1f, Color.BLACK) }
        loadBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply { max = 100; isIndeterminate = false }
        lb.addView(loadText); lb.addView(loadBar, LinearLayout.LayoutParams(dp(220), dp(8)).apply { topMargin = dp(10) })
        loadBox.addView(lb, FrameLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, Gravity.CENTER or Gravity.BOTTOM).apply { bottomMargin = dp(72) })
        playerView.overlayFrameLayout?.addView(loadBox, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        buildAnimViews(root)

        topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(20), dp(14), dp(20), dp(14))
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(0xCC000000.toInt(), 0x00000000))
        }
        titleView = TextView(this).apply { setTextColor(Color.WHITE); textSize = 18f; setTypeface(typeface, Typeface.BOLD); maxLines = 1 }
        topBar.addView(titleView, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        if (DiagLog.enabled(this)) {
            topBar.addView(btn("🩺 Proxer-Player", false) { openProxerTest() })
            topBar.addView(View(this), LinearLayout.LayoutParams(dp(10), 1))
        }
        qualityBtn = btn("⚙ Auto", false) { cycleQuality() }
        topBar.addView(qualityBtn)
        topBar.addView(View(this), LinearLayout.LayoutParams(dp(10), 1))
        topBar.addView(btn("Intro +85 s", false) { player.seekTo((player.currentPosition + INTRO_SKIP_MS).coerceAtMost(player.duration - 1000)) })
        topBar.addView(View(this), LinearLayout.LayoutParams(dp(10), 1))
        topBar.addView(btn("Nächste ⏭", false) { goNext() })
        root.addView(topBar, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT, Gravity.TOP))
        playerView.setControllerVisibilityListener(PlayerView.ControllerVisibilityListener { v -> topBar.visibility = v })

        statusBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            setPadding(dp(24), dp(24), dp(24), dp(24)); background = bg(0xEE141418.toInt())
        }
        statusSpinner = ProgressBar(this)
        statusText = TextView(this).apply { setTextColor(Color.WHITE); textSize = 16f; gravity = Gravity.CENTER; setPadding(0, dp(12), 0, dp(12)) }
        statusButton = btn("", true) {}
        statusButton2 = btn("", false) {}.apply { visibility = View.GONE }
        statusBox.addView(statusSpinner); statusBox.addView(statusText); statusBox.addView(statusButton)
        statusBox.addView(statusButton2, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = dp(10) })
        root.addView(statusBox, FrameLayout.LayoutParams(dp(420).coerceAtMost(resources.displayMetrics.widthPixels - dp(32)), WRAP_CONTENT, Gravity.CENTER))

        nextBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; visibility = View.GONE
            setPadding(dp(18), dp(16), dp(18), dp(16)); background = bg(0xEE141418.toInt())
        }
        nextTitle = TextView(this).apply { setTextColor(Color.WHITE); textSize = 17f; setTypeface(typeface, Typeface.BOLD) }
        nextCount = TextView(this).apply { setTextColor(0xFFAAAAAA.toInt()); textSize = 14f; setPadding(0, dp(4), 0, dp(12)) }
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        nextPlay = btn("▶ Jetzt abspielen", true) { goNext() }
        row.addView(nextPlay); row.addView(View(this), LinearLayout.LayoutParams(dp(10), 1))
        row.addView(btn("Abbrechen", false) { nextDismissed = true; hideNext(); playerView.requestFocus() })
        nextBox.addView(nextTitle); nextBox.addView(nextCount); nextBox.addView(row)
        root.addView(nextBox, FrameLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, Gravity.BOTTOM or Gravity.END).apply {
            setMargins(dp(24), dp(24), dp(32), dp(96))
        })
        setContentView(root)
    }

    private fun showStatus(msg: String, spinner: Boolean, button: String? = null, button2: String? = null, action2: (() -> Unit)? = null, action: (() -> Unit)? = null) {
        if (!spinner && ::transBox.isInitialized) hideTransition()
        if (!spinner && ::intro.isInitialized && (introRunning || intro.visibility == View.VISIBLE)) {
            introRunning = false; intro.cancel(); resolveStart = 0L; loadBox.visibility = View.GONE
        }
        statusBox.visibility = View.VISIBLE
        (0 until statusBox.childCount).map { statusBox.getChildAt(it) }.filter { it.tag == "link" }.forEach { statusBox.removeView(it) }
        statusButton2.visibility = if (button2 != null) View.VISIBLE else View.GONE
        if (button2 != null) { statusButton2.text = button2; statusButton2.setOnClickListener { action2?.invoke() } }
        statusText.text = msg
        statusSpinner.visibility = if (spinner) View.VISIBLE else View.GONE
        statusButton.visibility = if (button != null) View.VISIBLE else View.GONE
        if (button != null) {
            statusButton.text = button
            statusButton.setOnClickListener { action?.invoke() }
            statusButton.requestFocus()
        }
    }

    private fun hideStatus() { statusBox.visibility = View.GONE }


    // ------------------------------------------------------------------ Affenkönig-Intro & Folgenwechsel
    private var introPending = true
    private var introRunning = false
    private lateinit var intro: IntroView
    private lateinit var transBox: FrameLayout
    private lateinit var transText: TextView
    private var transStart = 0L

    private fun animationsOn(): Boolean =
        android.provider.Settings.Global.getFloat(contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f

    /** Bild + Höhe des Daumens der erhobenen Hand (dort hängt er am Seil). */
    private fun wukongRes(): Pair<Int, Float> {
        val c = java.util.Calendar.getInstance()
        val m = c.get(java.util.Calendar.MONTH) + 1; val d = c.get(java.util.Calendar.DAY_OF_MONTH)
        return when {
            (m == 12 && d == 31) || (m == 1 && d == 1) -> R.drawable.wukong_newyear to .391f
            m == 12 && d <= 26 -> R.drawable.wukong_advent to .311f
            m == 10 && d >= 24 -> R.drawable.wukong_halloween to .388f
            m == 12 || m <= 2 -> R.drawable.wukong_winter to .285f
            m <= 5 -> R.drawable.wukong_spring to .287f
            m <= 8 -> R.drawable.wukong_summer to .285f
            else -> R.drawable.wukong_autumn to .285f
        }
    }

    private fun buildAnimViews(root: FrameLayout) {
        val side = minOf(resources.displayMetrics.widthPixels, resources.displayMetrics.heightPixels)
        intro = IntroView(this).apply {
            visibility = View.GONE; importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            wukongRes().let { (res, ay) -> setMonkey(res, ay) }
        }
        // zwischen Vorschaubild und Fortschrittsanzeige
        loadBox.addView(intro, 2, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        loadBox.setOnClickListener { if (introRunning) endIntro() }
        transBox = FrameLayout(this).apply { setBackgroundColor(Color.BLACK); visibility = View.GONE; alpha = 0f }
        transText = TextView(this).apply { setTextColor(Color.WHITE); textSize = 26f; setTypeface(typeface, Typeface.BOLD); gravity = Gravity.CENTER }
        transBox.addView(transText, FrameLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, Gravity.CENTER))
        root.addView(transBox, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    }

    /** Beim ersten Öffnen: Vorhang zu, Affenkönig läuft herein, schwingt am Seil und zieht den Vorhang auf (~4 s). */
    private fun runIntro() {
        introPending = false
        if (!animationsOn()) return
        introRunning = true
        intro.start { endIntro() }
    }

    private fun endIntro() {
        if (!introRunning) return
        if (intro.visibility == View.VISIBLE) { intro.skip(); return }   // erst Vorhang flott öffnen
        introRunning = false
        player.playWhenReady = true
        if (player.playbackState == Player.STATE_READY) {
            loadBox.animate().alpha(0f).setDuration(350).withEndAction {
                loadBox.visibility = View.GONE; loadBox.alpha = 1f
            }.start()
        } else { main.removeCallbacks(loadTick); main.post(loadTick) }
    }

    /** Kurzer Übergang beim Folgenwechsel – gibt dem Player Zeit, die ersten Sekunden zu laden. */
    private fun showTransition(target: Int) {
        if (!animationsOn()) return
        transStart = android.os.SystemClock.elapsedRealtime()
        transText.text = "Folge $target"
        transText.translationX = dp(60).toFloat(); transText.alpha = 0f
        transBox.visibility = View.VISIBLE
        transBox.animate().alpha(1f).setDuration(200).start()
        transText.animate().translationX(0f).alpha(1f).setStartDelay(100).setDuration(400)
            .setInterpolator(android.view.animation.DecelerateInterpolator()).start()
        main.postDelayed({ hideTransition() }, 8_000)   // spätestens dann wieder freigeben
    }

    private fun hideTransition() {
        if (transBox.visibility != View.VISIBLE) return
        val wait = (900 - (android.os.SystemClock.elapsedRealtime() - transStart)).coerceAtLeast(0)
        main.postDelayed({
            transText.animate().translationX(-dp(60).toFloat()).alpha(0f).setDuration(300).start()
            transBox.animate().alpha(0f).setStartDelay(150).setDuration(350).withEndAction { transBox.visibility = View.GONE }.start()
        }, wait)
    }

    // ------------------------------------------------------------------ Lade-Ansicht
    private lateinit var loadBox: FrameLayout
    private lateinit var posterView: android.widget.ImageView
    private lateinit var loadText: TextView
    private lateinit var loadBar: ProgressBar
    private var firstFrame = false
    private var posterUrl: String? = null

    private fun loadPoster(url: String?, referer: String) {
        posterView.setImageDrawable(null); posterView.alpha = 0f
        posterUrl = url
        if (url == null) return
        Thread {
            val bmp = runCatching {
                val c = java.net.URL(url).openConnection() as java.net.HttpURLConnection
                c.connectTimeout = 8000; c.readTimeout = 8000
                c.setRequestProperty("Referer", referer); c.setRequestProperty("User-Agent", Ua.desktop(this))
                c.inputStream.use { android.graphics.BitmapFactory.decodeStream(it) }
            }.getOrNull()
            main.post {
                if (bmp != null && posterUrl == url && !isDestroyed) { posterView.setImageBitmap(bmp); posterView.animate().alpha(1f).setDuration(250).start() }
            }
        }.start()
    }

    /** Fortschritt bis zum Start bzw. Weiterlaufen anzeigen, damit Warten nicht nach Stillstand aussieht. */
    private var shownPct = 0
    private var resolveStart = 0L
    /** Balken läuft nur vorwärts – über Suche, Intro und Puffern hinweg ein durchgehender Fortschritt. */
    private fun setPct(p: Int, label: String) {
        shownPct = maxOf(shownPct, p.coerceIn(0, 100))
        loadBar.progress = shownPct
        loadText.text = "$label … $shownPct %" + (if (qualityLabel.isNotEmpty() && shownPct >= 30) " · $qualityLabel" else "")
    }

    /** Während der Stream gesucht wird: Balken schleicht auf 30 % zu (die Suche liefert keinen echten Fortschritt). */
    private val resolveTick = object : Runnable {
        override fun run() {
            if (loadBox.visibility != View.VISIBLE || resolveStart == 0L) return
            val el = android.os.SystemClock.elapsedRealtime() - resolveStart
            setPct((30 * (1 - Math.exp(-el / 5000.0))).toInt(), "Folge wird gesucht")
            main.postDelayed(this, 200)
        }
    }

    private val loadTick = object : Runnable {
        override fun run() {
            if (!::player.isInitialized) return
            val have = (player.bufferedPosition - player.currentPosition).coerceAtLeast(0)
            if (introRunning) {
                setPct(30 + (have * 70 / 5_000L).toInt(), "Folge wird geladen")
                main.postDelayed(this, 300); return
            }
            val buffering = player.playbackState == Player.STATE_BUFFERING && player.playWhenReady
            if (buffering) {
                if (!firstFrame) {
                    loadBox.visibility = View.VISIBLE
                    setPct(30 + (have * 70 / 5_000L).toInt().coerceAtMost(69), "Folge wird geladen")
                } else {
                    val need = if (rebuffers == 0) 5_000L else 15_000L
                    val pct = (have * 100 / need).toInt().coerceIn(0, 99)
                    loadBox.visibility = View.VISIBLE; loadBox.setBackgroundColor(Color.TRANSPARENT); posterView.visibility = View.GONE
                    loadText.text = "Lädt nach … $pct %" + (if (qualityLabel.isNotEmpty()) " · $qualityLabel" else "")
                    loadBar.progress = pct
                }
                main.postDelayed(this, 300)
            } else if (player.playbackState == Player.STATE_READY || player.playbackState == Player.STATE_ENDED) {
                if (!firstFrame || shownPct < 100) setPct(100, "Folge wird geladen")
                loadBox.visibility = View.GONE
            } else main.postDelayed(this, 300)
        }
    }

    private fun showLoading() {
        val continuing = resolveStart != 0L     // Balken lief schon während der Suche → weiterführen
        resolveStart = 0L; main.removeCallbacks(resolveTick)
        loadBox.setBackgroundColor(Color.BLACK); posterView.visibility = View.VISIBLE
        loadBox.visibility = View.VISIBLE; loadBox.alpha = 1f
        if (!continuing) shownPct = 0
        setPct(if (continuing) shownPct else 0, "Folge wird geladen")
        if (introPending) runIntro() else introPending = false
        main.removeCallbacks(loadTick); main.post(loadTick)
    }

    private fun fmt(ms: Long): String { val s = ms / 1000; return "%d:%02d".format(s / 60, s % 60) }
}
