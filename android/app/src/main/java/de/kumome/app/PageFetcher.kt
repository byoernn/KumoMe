package de.kumome.app

import android.annotation.SuppressLint
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * Lädt Proxer-Seiten (Desktop-Version) mit den Login-Cookies des Nutzers.
 * Erst per HTTP (schnell); landet man auf einer Cloudflare-Prüfseite, per unsichtbarer WebView.
 */
class PageFetcher(private val context: Context) {

    data class Page(val status: Int, val url: String, val html: String) {
        val isChallenge get() = looksLikeChallenge(status, html)
    }

    private val pool = Executors.newFixedThreadPool(3)
    private val main = Handler(Looper.getMainLooper())
    private var loader: WebView? = null
    private val queue = ArrayDeque<Triple<String, Long, (Page) -> Unit>>()
    private var busy = false

    fun fetch(url: String, cb: (Page) -> Unit) {
        pool.execute {
            val page = runCatching { http(url) }.getOrElse { Page(0, url, "") }
            main.post {
                if (page.isChallenge) viaWebView(url, cb) else cb(page)
            }
        }
    }

    /** Blockierend – nur aus Hintergrund-Threads. */
    fun http(url: String): Page {
        val cm = CookieManager.getInstance()
        var current = url
        repeat(6) {
            val c = URL(current).openConnection() as HttpURLConnection
            c.instanceFollowRedirects = false
            c.connectTimeout = 15_000; c.readTimeout = 25_000
            c.setRequestProperty("User-Agent", Ua.desktop(context))
            c.setRequestProperty("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
            c.setRequestProperty("Accept-Language", "de-DE,de;q=0.9,en;q=0.8")
            cm.getCookie(current)?.let { c.setRequestProperty("Cookie", it) }
            val code = c.responseCode
            c.headerFields["Set-Cookie"]?.forEach { cm.setCookie(current, it) }
            if (code in 300..399) {
                val loc = c.getHeaderField("Location")
                c.disconnect()
                if (loc == null) return Page(code, current, "")
                current = URL(URL(current), loc).toString()
                return@repeat
            }
            val stream = if (code >= 400) c.errorStream else c.inputStream
            val html = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            c.disconnect()
            cm.flush()
            return Page(code, current, html)
        }
        return Page(0, current, "")
    }

    // ---- Fallback über eine unsichtbare WebView (löst Cloudflare-JS-Prüfungen selbst) ----
    private fun viaWebView(url: String, cb: (Page) -> Unit) {
        queue.addLast(Triple(url, 500L, cb))
        if (!busy) next()
    }

    /** Seite mit ausgeführtem JavaScript laden (für Inhalte, die Proxer erst nachlädt). Nur vom Main-Thread. */
    fun rendered(url: String, cb: (Page) -> Unit) {
        queue.addLast(Triple(url, 3000L, cb))
        if (!busy) next()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun next() {
        val (url, delay, cb) = queue.removeFirstOrNull() ?: run { busy = false; return }
        busy = true
        val w = loader ?: WebView(context.applicationContext).also {
            it.settings.javaScriptEnabled = true
            it.settings.domStorageEnabled = true
            it.settings.blockNetworkImage = true
            it.settings.userAgentString = Ua.desktop(context)
            CookieManager.getInstance().setAcceptThirdPartyCookies(it, true)
            loader = it
        }
        var tries = 0
        var done = false
        fun grab() {
            if (done) return
            w.evaluateJavascript("document.documentElement.outerHTML") { raw ->
                val html = StreamResolver.decode(raw)
                val page = Page(200, w.url ?: url, html)
                if (!page.isChallenge || ++tries >= 12) {
                    done = true
                    cb(if (page.isChallenge) page.copy(status = 403) else page)
                    CookieManager.getInstance().flush()
                    next()
                } else main.postDelayed({ grab() }, 1000)
            }
        }
        w.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, u: String) { main.postDelayed({ grab() }, delay) }
        }
        w.loadUrl(url)
    }

    fun shutdown() {
        pool.shutdownNow()
        queue.clear()
        main.removeCallbacksAndMessages(null)
        loader?.destroy(); loader = null
    }

    companion object {
        fun looksLikeChallenge(status: Int, html: String): Boolean =
            (status == 403 || status == 503 || status == 429) &&
                Regex("""challenge-platform|cf-turnstile|cf_chl_|Just a moment|Attention Required""", RegexOption.IGNORE_CASE)
                    .containsMatchIn(html.take(20000))
    }
}
