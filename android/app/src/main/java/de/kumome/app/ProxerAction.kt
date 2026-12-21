package de.kumome.app

import android.annotation.SuppressLint
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient

/**
 * Führt eine Aktion auf einer Proxer-Seite aus, indem die Seite unsichtbar geladen und
 * dort der passende Knopf ausgelöst wird (Watchlist setzen, als geschaut markieren).
 * Ergebnis: "clicked: …", "none", "login", "error: …".
 */
class ProxerAction(private val context: Context) {
    private val main = Handler(Looper.getMainLooper())
    private val script by lazy { context.assets.open("action.js").bufferedReader().readText() }
    private var web: WebView? = null
    private var busy = false
    private val queue = ArrayDeque<Triple<String, String, (String) -> Unit>>()

    // Vorgeladene Seite: liegt sie schon in der unsichtbaren WebView, entfällt beim Klick das Laden
    private var readyUrl: String? = null
    private var readyAt = 0L
    private var preparing: String? = null

    /** Seite schon im Hintergrund laden, damit eine spätere Aktion sofort ausgelöst werden kann. */
    fun prepare(url: String) {
        if (busy || url == readyUrl && System.currentTimeMillis() - readyAt < 10 * 60_000 || url == preparing) return
        val w = view()
        preparing = url; readyUrl = null
        w.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, u: String) {
                if (preparing == url && !busy) { readyUrl = url; readyAt = System.currentTimeMillis(); preparing = null }
            }
        }
        w.loadUrl(url)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun view(): WebView = web ?: WebView(context.applicationContext).also {
        it.settings.javaScriptEnabled = true
        it.settings.domStorageEnabled = true
        it.settings.blockNetworkImage = true
        it.settings.mediaPlaybackRequiresUserGesture = true
        it.settings.userAgentString = Ua.desktop(context)
        CookieManager.getInstance().setAcceptThirdPartyCookies(it, true)
        it.webChromeClient = object : WebChromeClient() {
            override fun onJsAlert(v: WebView?, u: String?, m: String?, r: JsResult): Boolean { r.confirm(); return true }
            override fun onJsConfirm(v: WebView?, u: String?, m: String?, r: JsResult): Boolean { r.confirm(); return true }
        }
        web = it
    }

    fun run(url: String, kind: String, cb: (String) -> Unit) {
        queue.addLast(Triple(url, kind, cb))
        if (!busy) next()
    }

    private fun next() {
        val (url, kind, cb) = queue.removeFirstOrNull() ?: run { busy = false; return }
        busy = true
        val w = view()
        val prepared = url == readyUrl && w.url != null && System.currentTimeMillis() - readyAt < 10 * 60_000
        // Nach einer Aktion hat sich die Seite verändert → beim nächsten Mal neu laden
        readyUrl = null; preparing = null
        var done = false
        var tries = 0
        fun finish(result: String) {
            if (done) return
            done = true
            DiagLog.d(context, "aktion $kind $url → $result (vorgeladen=$prepared, versuche=$tries)")
            if (!result.startsWith("clicked") && !result.startsWith("select")) {
                w.evaluateJavascript("document.documentElement.outerHTML") { raw ->
                    StreamResolver.lastDebug = "<!-- action $kind $url → $result -->\n" + StreamResolver.decode(raw)
                }
            }
            // Zeit lassen, damit der AJAX-Aufruf der Seite durchläuft
            main.postDelayed({
                CookieManager.getInstance().flush()
                cb(result)
                next()
            }, if (result.startsWith("clicked") || result.startsWith("select")) 2500 else 0)
        }
        fun attempt() {
            if (done) return
            w.evaluateJavascript("$script\nPFAction('$kind')") { raw ->
                val r = StreamResolver.decode(raw)
                if (r == "none" && ++tries < 6) main.postDelayed({ attempt() }, 700) else finish(r.ifEmpty { "none" })
            }
        }
        w.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, u: String) { if (!done && tries == 0) main.postDelayed({ attempt() }, 600) }
        }
        main.postDelayed({ finish("error: Zeitüberschreitung") }, 30_000)
        if (prepared) {
            // Seite liegt schon bereit: sofort klicken; falls nichts gefunden wird, doch frisch laden
            w.webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, u: String) { if (!done) main.postDelayed({ attempt() }, 600) }
            }
            w.evaluateJavascript("$script\nPFAction('$kind')") { raw ->
                val r = StreamResolver.decode(raw)
                if (r.startsWith("clicked") || r.startsWith("select") || r == "login" || r == "notfound") finish(r) else w.loadUrl(url)
            }
        } else w.loadUrl(url)
    }

    fun destroy() { web?.destroy(); web = null }
}
