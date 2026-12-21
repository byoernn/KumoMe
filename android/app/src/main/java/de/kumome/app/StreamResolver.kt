package de.kumome.app

import android.annotation.SuppressLint
import android.net.Uri
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.webkit.CookieManager
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import org.json.JSONTokener

/**
 * Öffnet die Proxer-Folgenseite unsichtbar in einer WebView (mit den Login-Cookies des Nutzers),
 * liest die Stream-Liste aus, setzt optional das Lesezeichen und ermittelt bei Proxer-Streams
 * die direkte MP4-Adresse. Alles läuft im Haupt-Thread (WebView-Pflicht).
 */
class StreamResolver(private val context: Context) {

    data class Result(
        val state: String,          // ok | cloudflare | captcha | login | nostream | error
        val title: String = "",
        val mp4: String? = null,
        val embed: String? = null,
        val hasNext: Boolean = false,
        val bookmark: String = "",
        val message: String = "",
        val referer: String = "https://stream.proxer.me/",
        val providers: List<Pair<String, String>> = emptyList(),
        val otherStreams: Boolean = true,
        val fallback: String? = null,   // MP4 in kleinerer Auflösung, falls HLS nicht spielt
        val poster: String? = null,     // Vorschaubild der Folge (wird während des Ladens gezeigt)
    )

    private val main = Handler(Looper.getMainLooper())
    private var web: WebView? = null
    private var job = 0

    private val extractJs by lazy { context.assets.open("extract.js").bufferedReader().readText() }
    private val bookmarkJs by lazy { context.assets.open("bookmark.js").bufferedReader().readText() }

    @SuppressLint("SetJavaScriptEnabled")
    private fun webView(): WebView = web ?: WebView(context.applicationContext).also { w ->
        w.settings.javaScriptEnabled = true
        w.settings.domStorageEnabled = true
        w.settings.mediaPlaybackRequiresUserGesture = true
        w.settings.blockNetworkImage = true
        w.settings.userAgentString = Ua.desktop(context)
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true)
        w.webChromeClient = object : WebChromeClient() {
            override fun onJsAlert(view: WebView?, url: String?, message: String?, result: JsResult): Boolean { result.confirm(); return true }
            override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult): Boolean { result.confirm(); return true }
        }
        web = w
    }

    /** [bookmarkOnly]: nur das Lesezeichen setzen (Stream kam schon aus dem Vorladen). */
    fun resolve(id: String, ep: Int, lang: String, setBookmark: Boolean, bookmarkOnly: Boolean = false, cb: (Result) -> Unit) {
        val myJob = ++job
        val w = webView()
        val net = java.util.Collections.synchronizedList(mutableListOf<String>())
        var done = false
        val finish = { r: Result ->
            if (!done && myJob == job) {
                done = true
                DiagLog.d(context, "stream $id/$ep/$lang → ${r.state} quelle=${r.mp4?.take(160)} ersatz=${r.fallback?.take(100)} referer=${r.referer}\n  netz: " +
                    synchronized(net) { net.filterNot { SKIP_NET.containsMatchIn(it) }.joinToString("\n  netz: ") { it.take(200) } })
                captureDebug(w, "$id/$ep/$lang ${r.state} mp4=${r.mp4}", synchronized(net) { net.toList() })
                Log.i(TAG, "resolve $id/$ep/$lang → ${r.state} mp4=${r.mp4 != null} embed=${r.embed}")
                w.webViewClient = WebViewClient()
                w.loadUrl("about:blank")
                cb(r)
            }
        }
        main.postDelayed({ finish(Result("error", message = "Zeitüberschreitung beim Laden von Proxer")) }, 45_000)

        val watchUrl = "https://proxer.me/watch/$id/$ep/$lang"
        var stage = "watch"
        var polls = 0
        var page: JSONObject? = null

        // Kandidaten der Reihe nach probieren: erst Proxer-Streams, dann andere Einbettungen
        var cands = ArrayDeque<String>()
        var nested = 0
        var current = ""

        fun loadNext() {
            val p = page!!
            val u = cands.removeFirstOrNull() ?: run { finish(result(p, mp4 = null)); return }
            stage = "embed"; polls = 0; current = u
            w.loadUrl(u, mapOf("Referer" to "https://proxer.me/"))
        }

        fun pollEmbed() {
            if (done) return
            w.evaluateJavascript(EMBED_JS) { raw ->
                val o = runCatching { JSONObject(decode(raw)) }.getOrNull()
                val url = o?.optString("v").orEmpty()
                val alt = o?.optString("a").orEmpty().ifEmpty { null }
                val poster = o?.optString("p").orEmpty().ifEmpty { null }
                val frame = o?.optString("f").orEmpty()
                val p = page!!
                // Der Browser-Player nutzt oft HLS (hls.js → blob:), die MP4 im HTML ist dann nur
                // ein gedrosselter Fallback. Ein vom Player geladenes Manifest hat daher Vorrang.
                val hls = synchronized(net) { net.firstOrNull { HLS.containsMatchIn(it) } }
                val ref = runCatching { Uri.parse(w.url ?: current).let { "${it.scheme}://${it.host}/" } }.getOrDefault("https://proxer.me/")
                when {
                    hls != null -> finish(result(p, mp4 = hls).copy(referer = ref, fallback = alt, poster = poster))
                    url.isNotEmpty() && (HLS.containsMatchIn(url) || polls >= 5) -> finish(result(p, mp4 = url).copy(referer = ref, fallback = alt?.takeIf { it != url }, poster = poster))
                    url.isNotEmpty() -> { polls++; main.postDelayed({ pollEmbed() }, 700) }
                    ++polls < 12 -> main.postDelayed({ pollEmbed() }, 700)
                    // Player steckt in einem weiteren iframe → diesem einmal folgen
                    frame.isNotEmpty() && nested++ < 2 -> cands.addFirst(frame).also { loadNext() }
                    else -> loadNext()
                }
            }
        }

        fun loadEmbed() {
            val p = page!!
            val arr = p.optJSONArray("candidates")
            cands = ArrayDeque((0 until (arr?.length() ?: 0)).map { arr!!.getString(it) })
            if (cands.isEmpty()) p.optString("proxerStream").takeIf { it.isNotEmpty() }?.let { cands.add(it) }
            loadNext()
        }

        fun pollWatch() {
            if (done || stage != "watch") return
            val js = "var PF_ID='$id', PF_EP=$ep, PF_LANG='$lang';\n$extractJs"
            w.evaluateJavascript(js) { raw ->
                val o = runCatching { JSONObject(decode(raw)) }.getOrNull()
                when (val st = o?.optString("state") ?: "wait") {
                    "ok" -> {
                        page = o
                        if (setBookmark) {
                            stage = "bookmark"
                            w.evaluateJavascript(bookmarkJs) { b ->
                                o!!.put("bookmark", decode(b))
                                if (bookmarkOnly) main.postDelayed({ finish(Result("ok", bookmark = decode(b))) }, 1500)
                                else main.postDelayed({ loadEmbed() }, 1500)
                            }
                        } else loadEmbed()
                    }
                    "wait", "cloudflare-auto" -> if (++polls < 20) main.postDelayed({ pollWatch() }, 800)
                        else finish(Result(if (st == "wait") "nostream" else "cloudflare", message = MESSAGES[st] ?: ""))
                    else -> finish(Result(st, title = o?.optString("title") ?: "", message = MESSAGES[st] ?: st))
                }
            }
        }

        w.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val u = request.url.toString()
                if (stage == "embed" && !u.startsWith("data:") && net.size < 300) net.add(u)
                return null
            }
            override fun onPageFinished(view: WebView, url: String) {
                if (done || myJob != job) return
                when (stage) {
                    "watch" -> { polls = 0; main.postDelayed({ pollWatch() }, 400) }
                    "embed" -> main.postDelayed({ pollEmbed() }, 300)
                }
            }
        }
        w.loadUrl(watchUrl)
    }

    private fun result(p: JSONObject, mp4: String?) = Result(
        state = if (mp4 != null || p.optString("firstEmbed").isNotEmpty()) "ok" else "nostream",
        title = p.optString("title"),
        mp4 = mp4,
        embed = p.optString("firstEmbed").ifEmpty { null },
        hasNext = p.optBoolean("hasNext"),
        bookmark = p.optString("bookmark"),
        message = if (mp4 == null) noStreamMessage(p) else "",
        providers = p.optJSONArray("providers")?.let { a ->
            (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { it.optString("name") to it.optString("url") } }
                .filter { it.second.startsWith("http") }
        } ?: emptyList(),
        otherStreams = (p.optJSONArray("candidates")?.length() ?: 0) > 0,
    )

    /** Hinweis, wenn sich kein Video abspielen lässt: welche Anbieter Proxer für diese Folge listet. */
    private fun noStreamMessage(p: JSONObject): String {
        val arr = p.optJSONArray("streams")
        val names = (0 until (arr?.length() ?: 0)).mapNotNull { i ->
            arr!!.optJSONObject(i)?.let { o -> o.optString("name").ifEmpty { o.optString("type") }.takeIf { it.isNotBlank() && it != "iframe" && it != "link" } }
        }.distinct()
        val official = names.filter { Regex("crunchyroll|netflix|amazon|prime|anime.?on.?demand|wakanim|prosieben|maxx|steam|youtube|disney|adn", RegexOption.IGNORE_CASE).containsMatchIn(it) }
        return when {
            official.isNotEmpty() -> "Diese Folge gibt es offiziell bei ${official.joinToString(", ")}. Links von Proxer:"
            names.isNotEmpty() -> "Kein direkt abspielbarer Stream. Links von Proxer:"
            else -> "Kein Proxer-Stream gefunden – nur externe Hoster."
        }
    }

    /** Seite für die Diagnose aufheben (wird beim Teilen in die ZIP gepackt). */
    private fun captureDebug(w: WebView, label: String, net: List<String>) {
        val url = w.url ?: ""
        w.evaluateJavascript("document.documentElement.outerHTML") { raw ->
            lastDebug = "<!-- $label | $url -->\n<!-- Netzwerk:\n" + net.joinToString("\n") { it.take(300).replace("--", "- -") } + "\n-->\n" + decode(raw)
        }
    }

    fun cancel() { job++; web?.stopLoading() }

    fun destroy() { cancel(); web?.destroy(); web = null }

    companion object {
        private const val TAG = "StreamResolver"
        private val SKIP_NET = Regex("""\.(png|jpe?g|gif|webp|svg|css|woff2?|ttf|ico)(\?|$)""", RegexOption.IGNORE_CASE)
        private val HLS = Regex("""\.m3u8(\?|$)|/manifest/video\.m3u8""", RegexOption.IGNORE_CASE)
        @Volatile var lastDebug: String = ""
        private val MESSAGES = mapOf(
            "cloudflare" to "Proxer/Cloudflare möchte eine Sicherheitsprüfung. Öffne die Seite einmal und bestätige sie.",
            "cloudflare-auto" to "Proxer/Cloudflare-Prüfung dauert zu lange. Öffne die Seite einmal und bestätige sie.",
            "captcha" to "Proxer verlangt ein Captcha. Öffne die Seite einmal und löse es.",
            "login" to "Bitte melde dich zuerst bei Proxer an.",
            "wait" to "Für diese Folge wurde kein Stream gefunden.",
        )
        private const val EMBED_JS = """(function(){
  function ok(u){return u&&!/^blob:|^data:/i.test(u);}
  var u='',alt='',po='',vs=document.querySelectorAll('video,video source');
  // Proxers Plyr-Player: Quellenliste mit HLS (adaptiv) und MP4 in mehreren Auflösungen.
  // Die MP4 im <video>-Tag ist nur der 1080p-Fallback und wird vom Server gedrosselt.
  try{var pl=window.plyr_config&&plyr_config.playlist&&plyr_config.playlist[0];var ss=(pl&&pl.sources)||[];po=(pl&&pl.poster)||'';
    for(var j=0;j<ss.length;j++){var sj=ss[j];if(!u&&sj.src&&(/mpegurl/i.test(sj.type||'')||/\.m3u8/i.test(sj.src)))u=sj.src;}
    var best=null;for(var j=0;j<ss.length;j++){var sj=ss[j];if(/mp4/i.test(sj.type||'')&&sj.src&&(sj.bitrate||0)<=1500000&&(!best||(sj.bitrate||0)>(best.bitrate||0)))best=sj;}
    if(best)alt=best.src;}catch(e){}
  for(var i=0;i<vs.length&&!u;i++){var c=vs[i].currentSrc||vs[i].getAttribute('src')||vs[i].src;if(ok(c))u=c;}
  var h=document.documentElement.outerHTML;
  // Proxer-Stream über Cloudflare Stream: <stream src="ID"> bzw. videodelivery.net/ID → HLS-Manifest
  if(!u){var cf=h.match(/<stream[^>]*src=["']([0-9a-f]{20,})/i)||h.match(/(?:videodelivery\.net|cloudflarestream\.com)\/([0-9a-f]{20,})/i);if(cf)u='https://videodelivery.net/'+cf[1]+'/manifest/video.m3u8';}
  var hm=h.match(/(https?:)?\/\/[^"'\s<>\\]+\.m3u8(\?[^"'\s<>\\]*)?/i);if(hm&&!/\.m3u8/i.test(u||''))u=hm[0];
  if(!u){var m=h.match(/(https?:)?\/\/[^"'\s<>\\]+\.(mp4|m3u8)(\?[^"'\s<>\\]*)?/i);u=m&&m[0];}
  if(u&&u.indexOf('//')===0)u='https:'+u;
  var f=document.querySelector('iframe[src]');var fs=f?f.src:'';
  if(!po){var ve=document.querySelector('video[poster]');po=ve?ve.poster:'';}
  return JSON.stringify({v:u||'',a:alt,p:/^https?:/.test(po)?po:'',f:/^https?:/.test(fs)?fs:''});})()"""

        /** evaluateJavascript liefert JSON-kodierte Werte; Strings kommen in Anführungszeichen. */
        fun decode(raw: String?): String {
            if (raw == null || raw == "null") return ""
            return runCatching { JSONTokener(raw).nextValue() as? String ?: raw }.getOrDefault(raw)
        }
    }
}
