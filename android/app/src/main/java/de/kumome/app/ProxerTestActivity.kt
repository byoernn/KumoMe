package de.kumome.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.KeyEvent
import android.webkit.ConsoleMessage
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast

/**
 * Diagnosemodus: zeigt eine Proxer-Seite in einem normalen Browser-Fenster und schreibt mit,
 * was die Seite lädt. So lässt sich vergleichen, was Proxer im Browser anders macht als die App.
 */
class ProxerTestActivity : Activity() {
    private lateinit var web: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val url = intent.getStringExtra("url") ?: "https://proxer.me/"
        val mobile = intent.getBooleanExtra("mobile", false)
        DiagLog.log("=== TEST-BROWSER ${if (mobile) "mobil" else "desktop"}: $url ===")
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        if (!mobile) web.settings.userAgentString = Ua.desktop(this)
        web.settings.useWideViewPort = !mobile; web.settings.loadWithOverviewMode = true
        web.settings.builtInZoomControls = true; web.settings.displayZoomControls = false
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        web.setBackgroundColor(Color.BLACK)
        web.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(m: ConsoleMessage): Boolean {
                if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR || m.messageLevel() == ConsoleMessage.MessageLevel.WARNING)
                    DiagLog.log("test konsole ${m.messageLevel()}: ${m.message().take(300)} (${m.sourceId().takeLast(60)}:${m.lineNumber()})")
                return false
            }
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? {
                val u = req.url.toString()
                if (!u.startsWith("data:") && !SKIP.containsMatchIn(u)) {
                    val range = req.requestHeaders.entries.firstOrNull { it.key.equals("Range", true) }?.value
                    DiagLog.log("test ${req.method} ${u.take(300)}" + (range?.let { " [Range $it]" } ?: "") + if (req.isForMainFrame) " [Hauptseite]" else "")
                }
                return null
            }
            override fun onReceivedHttpError(view: WebView, req: WebResourceRequest, r: WebResourceResponse) {
                DiagLog.log("test HTTP ${r.statusCode} ${req.url.toString().take(200)}")
            }
            override fun onReceivedError(view: WebView, req: WebResourceRequest, e: WebResourceError) {
                DiagLog.log("test FEHLER ${e.errorCode} ${e.description} ${req.url.toString().take(200)}")
            }
            override fun onPageFinished(view: WebView, url: String) { DiagLog.log("test seite fertig: ${url.take(250)}") }
        }
        setContentView(web)
        web.loadUrl(url)
        Toast.makeText(this, "Test-Browser: Aktion wie auf proxer.me ausführen, dann Zurück und „Diagnose senden“.", Toast.LENGTH_LONG).show()
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK && web.canGoBack()) { web.goBack(); return true }
        return super.onKeyDown(keyCode, event)
    }

    override fun onDestroy() {
        DiagLog.log("=== TEST-BROWSER Ende ===")
        web.loadUrl("about:blank"); web.destroy()
        super.onDestroy()
    }

    companion object {
        private val SKIP = Regex("""\.(png|jpe?g|gif|webp|svg|css|woff2?|ttf|ico)(\?|$)""", RegexOption.IGNORE_CASE)
        fun start(ctx: Context, url: String, mobile: Boolean = false) =
            ctx.startActivity(Intent(ctx, ProxerTestActivity::class.java).putExtra("url", url).putExtra("mobile", mobile))
    }
}
