package de.kumome.app

import android.annotation.SuppressLint
import android.app.UiModeManager
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    companion object {
        const val APP = "https://appassets.androidplatform.net/assets/app.html"
        private val WATCH = Regex("""^https?://(?:www\.)?proxer\.me/watch/(\d+)/(\d+)/(\w+)""")
        private const val LOGGED_IN_JS = "(function(){" +
            "if(document.querySelector('a[href*=\"logout\" i],form[action*=\"logout\" i],input[name=\"task\"][value*=\"logout\" i],[onclick*=\"logout\" i]'))return true;" +
            // Proxers Login-Seite im angemeldeten Zustand: „Du bist eingeloggt als …“ mit Logout-Knopf
            "if(/eingeloggt als|angemeldet als|logged in as/i.test(document.body?document.body.innerText:''))return true;" +
            "var b=[].slice.call(document.querySelectorAll('button,input[type=submit],input[type=button],a'));" +
            "if(b.some(function(e){return /^\\s*(logout|abmelden|ausloggen)\\s*$/i.test(e.value||e.textContent||'');}))return true;" +
            "return document.querySelector('input[type=password]')?false:'nopw';})()"
        private val ALLOWED_HOSTS = Regex("""(^|\.)(proxer\.me|appassets\.androidplatform\.net|challenges\.cloudflare\.com)$""")
    }

    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private lateinit var history: History
    private lateinit var fetcher: PageFetcher
    private lateinit var actions: ProxerAction
    private val streamPrefetcher by lazy { StreamResolver(this) }
    private var preparingStream: String? = null
    private val assetLoader by lazy {
        WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
    }
    private val injectJs by lazy {
        assets.open("spatial.js").bufferedReader().readText() + "\n" + assets.open("inject.js").bufferedReader().readText()
    }
    private var bypassUrl: String? = null      // diese Folgenseite NICHT an den eigenen Player umleiten
    private var loginMode = false
    @Volatile private var captchaReturn: String? = null   // App-Ansicht, zu der nach gelöstem Captcha zurückgekehrt wird
    @Volatile private var currentUrl = ""
    private var customView: View? = null

    private val isTv by lazy {
        (getSystemService(UI_MODE_SERVICE) as UiModeManager).currentModeType == Configuration.UI_MODE_TYPE_TELEVISION ||
            packageManager.hasSystemFeature("android.software.leanback") ||
            packageManager.hasSystemFeature("amazon.hardware.fire_tv")
    }

    private val onApp get() = currentUrl.startsWith(APP)
    private val onProxer get() = Uri.parse(currentUrl).host?.endsWith("proxer.me") == true

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        history = History(this)
        fetcher = PageFetcher(this)
        actions = ProxerAction(this)

        // Android 15 zeichnet bis unter Status- und Navigationsleiste → Abstand selbst setzen
        WindowCompat.setDecorFitsSystemWindows(window, false)
        root = FrameLayout(this).apply { setBackgroundColor(Color.parseColor("#0B0B0F")) }
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        web = WebView(this)
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)

        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            loadWithOverviewMode = true
            useWideViewPort = true
            builtInZoomControls = true
            displayZoomControls = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            userAgentString = Ua.desktop(this@MainActivity)
            // Schriftgröße aus den Android-Einstellungen übernehmen (Barrierefreiheit)
            textZoom = (resources.configuration.fontScale * 100).toInt().coerceIn(85, 200)
        }
        web.setBackgroundColor(Color.parseColor("#0B0B0F"))
        web.addJavascriptInterface(Bridge(), "PF")
        web.isFocusable = true
        web.isFocusableInTouchMode = true

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                assetLoader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.isForMainFrame && handleUrl(request.url.toString())

            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                currentUrl = url
                if (WATCH.containsMatchIn(url) && url != bypassUrl && captchaReturn == null) {
                    view.stopLoading()
                    handleUrl(url)
                    if (view.canGoBack()) view.goBack()
                }
            }

            override fun onPageFinished(view: WebView, url: String) {
                currentUrl = url
                // Zurück in der App: ein offener Captcha-Modus ist damit beendet
                if (url.startsWith(APP)) {
                    captchaReturn = null; loginMode = false
                    if (view.settings.userAgentString != Ua.desktop(this@MainActivity)) view.settings.userAgentString = Ua.desktop(this@MainActivity)
                }
                // Handy-Breite nur für Login/Captcha, sonst Proxers Desktop-Layout
                view.settings.useWideViewPort = !(loginMode || captchaReturn != null)
                CookieManager.getInstance().flush()
                if (Uri.parse(url).host?.endsWith("proxer.me") != true) return
                view.evaluateJavascript(injectJs, null)
                val onLoginPage = Regex("""^https?://(?:www\.)?proxer\.me/login""", RegexOption.IGNORE_CASE).containsMatchIn(url)
                if (loginMode || (onLoginPage && captchaReturn == null)) {
                    // Eingeloggt, sobald ein Abmelden-Link da ist – oder kein Passwortfeld mehr und nicht mehr auf der Login-Seite
                    view.evaluateJavascript(LOGGED_IN_JS) { r ->
                        if (r == "true" || (loginMode && r == "\"nopw\"" && !url.contains("login", ignoreCase = true))) {
                            loginMode = false
                            Toast.makeText(this@MainActivity, "Angemeldet ✓", Toast.LENGTH_SHORT).show()
                            openApp("#/")
                        }
                    }
                }
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                customView = view
                root.addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            }
            override fun onHideCustomView() {
                customView?.let { root.removeView(it) }
                customView = null
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                when {
                    customView != null -> web.webChromeClient?.onHideCustomView()
                    onApp -> web.evaluateJavascript("window.pfBack ? pfBack() : false") { handled ->
                        // Startseite: App nur in den Hintergrund legen statt sie zu beenden –
                        // beim Wiederöffnen geht es dann nahtlos weiter
                        if (handled != "true") moveTaskToBack(true)
                    }
                    loginMode -> { loginMode = false; openApp("#/login") }
                    captchaReturn != null -> { captchaReturn = null; openApp("#/") }
                    web.canGoBack() -> web.goBack()
                    else -> openApp("#/")
                }
            }
        })

        if (!handleIntent(intent)) openApp("#/")
        web.requestFocus()
    }

    private fun openApp(hash: String) {
        if (onApp) web.evaluateJavascript("location.hash=${JSONObject.quote(hash)}", null)
        else web.loadUrl(APP + hash)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent?): Boolean {
        val url = intent?.getStringExtra("url") ?: return false
        if (intent.getBooleanExtra("bypass", false)) bypassUrl = url
        web.loadUrl(url)
        return true
    }

    /** true = Navigation übernommen (nicht in der WebView laden) */
    private fun handleUrl(url: String): Boolean {
        // Während des Captchas die Proxer-Seite in Ruhe laden lassen (inject.js meldet sich danach)
        if (captchaReturn != null && Uri.parse(url).host?.endsWith("proxer.me") == true) return false
        WATCH.find(url)?.let { m ->
            if (url == bypassUrl) return false
            val (id, ep, lang) = m.destructured
            PlayerActivity.start(this, id, ep.toInt(), lang)
            return true
        }
        // Manga-Kapitel im eigenen Leser öffnen
        if (!loginMode && url != bypassUrl) Regex("""^https?://(?:www\.)?proxer\.me/(?:read|chapter)/(\d+)/(\d+)/(\w+)""").find(url)?.let {
            val (id, ch, lang) = it.destructured
            openApp("#/read/$id/$ch/$lang"); return true
        }
        // Proxer-Infoseiten in der eigenen Detailansicht öffnen (außer beim Login)
        if (!loginMode) Regex("""^https?://(?:www\.)?proxer\.me/info/(\d+)""").find(url)?.let {
            openApp("#/anime/${it.groupValues[1]}"); return true
        }
        val host = Uri.parse(url).host ?: return true
        if (ALLOWED_HOSTS.containsMatchIn(host)) return false
        // Fremde Seiten (z. B. Zahlungsanbieter auf der Spendenseite) im Browser öffnen, wenn es einen gibt
        if (url.startsWith("https://")) openExternal(url)
        return true
    }

    private fun openExternal(url: String): Boolean = try {
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE))
        true
    } catch (e: Exception) { false }

    override fun onResume() {
        super.onResume()
        if (onApp) web.evaluateJavascript("window.pfResume && pfResume()", null)
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onDestroy() {
        // Alte WebViews und Hintergrund-Abrufe sauber beenden, damit eine neu gestartete App nicht daran hängt
        runCatching { fetcher.shutdown() }
        runCatching { actions.destroy() }
        runCatching { streamPrefetcher.destroy() }
        runCatching { (web.parent as? ViewGroup)?.removeView(web); web.destroy() }
        super.onDestroy()
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
        if (keyCode == KeyEvent.KEYCODE_MENU) { loginMode = false; captchaReturn = null; openApp("#/"); return true }
        return super.onKeyDown(keyCode, event)
    }

    /** Schnittstelle für app.html und inject.js */
    inner class Bridge {
        private fun trusted(): Boolean = onApp || onProxer

        @JavascriptInterface fun isTv(): Boolean = isTv
        @JavascriptInterface fun version(): String = BuildConfig.VERSION_NAME

        /** Lädt eine Proxer-Seite; Ergebnis kommt asynchron über window.pfOnFetch(id, status, url, html). */
        @JavascriptInterface fun fetch(url: String, id: Int) {
            if (!trusted() || Uri.parse(url).host?.endsWith("proxer.me") != true) return
            runOnUiThread {
                val t0 = System.currentTimeMillis()
                if (!url.contains("ucp?s=reminder")) DiagLog.lastProxerUrl = url
                fetcher.fetch(url) { p ->
                    DiagLog.d(this@MainActivity, "seite ${p.status} ${System.currentTimeMillis() - t0} ms ${p.html.length / 1024} KB $url" + if (p.url != url) " → ${p.url}" else "")
                    // aktuelle URL der WebView prüfen (currentUrl kann beim Wiederöffnen noch veraltet sein)
                    if (web.url?.startsWith(APP) == true || onApp) web.evaluateJavascript(
                        "window.pfOnFetch && pfOnFetch($id, ${p.status}, ${JSONObject.quote(p.url)}, ${JSONObject.quote(p.html)})", null)
                }
            }
        }

        /** Wie fetch, aber mit ausgeführtem JavaScript (unsichtbare WebView). */
        @JavascriptInterface fun fetchRendered(url: String, id: Int) {
            if (!trusted() || Uri.parse(url).host?.endsWith("proxer.me") != true) return
            runOnUiThread {
                val t0 = System.currentTimeMillis()
                if (!url.contains("ucp?s=reminder")) DiagLog.lastProxerUrl = url
                fetcher.rendered(url) { p ->
                    DiagLog.d(this@MainActivity, "seite(js) ${p.status} ${System.currentTimeMillis() - t0} ms ${p.html.length / 1024} KB $url" + if (p.url != url) " → ${p.url}" else "")
                    // aktuelle URL der WebView prüfen (currentUrl kann beim Wiederöffnen noch veraltet sein)
                    if (web.url?.startsWith(APP) == true || onApp) web.evaluateJavascript(
                        "window.pfOnFetch && pfOnFetch($id, ${p.status}, ${JSONObject.quote(p.url)}, ${JSONObject.quote(p.html)})", null)
                }
            }
        }

        /** Proxer-Seite für eine spätere Aktion schon im Hintergrund laden. */
        @JavascriptInterface fun prepareAction(url: String) {
            if (!onApp || Uri.parse(url).host?.endsWith("proxer.me") != true) return
            runOnUiThread { actions.prepare(url) }
        }

        /** Knopf auf einer Proxer-Seite auslösen; Ergebnis über window.pfOnAction(id, result). */
        @JavascriptInterface fun action(kind: String, url: String, id: Int) {
            if (!onApp || Uri.parse(url).host?.endsWith("proxer.me") != true || !Regex("^(bookmark|finished|unbookmark:\\d+)\$").matches(kind)) return
            runOnUiThread {
                actions.run(url, kind) { r ->
                    if (onApp) web.evaluateJavascript("window.pfOnAction && pfOnAction($id, ${JSONObject.quote(r)})", null)
                }
            }
        }

        @JavascriptInterface fun history(): String = if (trusted()) history.allJson() else "[]"
        @JavascriptInterface fun episodeStates(id: String): String = if (trusted()) history.episodeStates(id) else "{}"
        @JavascriptInterface fun remove(id: String) { if (trusted()) history.remove(id) }
        @JavascriptInterface fun play(id: String, ep: Int, lang: String) {
            if (trusted()) runOnUiThread { PlayerActivity.start(this@MainActivity, id, ep, lang) }
        }
        @JavascriptInterface fun playFromStart(id: String, ep: Int, lang: String) {
            if (!trusted()) return
            runOnUiThread { PlayerActivity.start(this@MainActivity, id, ep, lang, fromStart = true) }
        }

        /** Proxer-Seite direkt anzeigen (Login, Captcha, Fallback). */
        @JavascriptInterface fun openProxer(url: String) {
            if (!trusted()) return
            runOnUiThread { if (Uri.parse(url).host?.endsWith("proxer.me") == true) { bypassUrl = url; web.loadUrl(url) } }
        }
        @JavascriptInterface fun login() {
            if (!trusted()) return
            runOnUiThread { loginMode = true; web.settings.useWideViewPort = false; web.loadUrl("https://proxer.me/login"); web.requestFocus() }
        }
        @JavascriptInterface fun logout() {
            if (!onApp) return
            runOnUiThread {
                CookieManager.getInstance().removeAllCookies { CookieManager.getInstance().flush() }
                openApp("#/login")
            }
        }
        /** Captcha-Seite aufgeräumt anzeigen; nach dem Lösen geht es zur App-Ansicht [returnHash] zurück. */
        @JavascriptInterface fun captcha(url: String, returnHash: String) {
            if (!onApp) return
            runOnUiThread {
                if (Uri.parse(url).host?.endsWith("proxer.me") != true) return@runOnUiThread
                captchaReturn = if (returnHash.startsWith("#/")) returnHash else "#/"
                web.settings.useWideViewPort = false
                // Cloudflare Turnstile scheitert, wenn sich ein Handy als Windows-PC ausgibt → für die Prüfung den echten UA nutzen
                web.settings.userAgentString = null
                bypassUrl = url
                web.loadUrl(url)
            }
        }
        @JavascriptInterface fun captchaActive(): Boolean = captchaReturn != null
        @JavascriptInterface fun loginActive(): Boolean = loginMode
        @JavascriptInterface fun captchaDone() {
            if (!trusted()) return
            runOnUiThread {
                val h = captchaReturn ?: return@runOnUiThread
                captchaReturn = null
                Toast.makeText(this@MainActivity, "Bestätigt ✓", Toast.LENGTH_SHORT).show()
                openApp(h)
            }
        }
        /** Proxer-Spendenseite – im Browser des Geräts (Zahlungsanbieter), sonst in der App. */
        @JavascriptInterface fun donate() {
            if (!onApp) return
            runOnUiThread {
                val url = "https://proxer.me/donate"
                if (!openExternal(url)) web.loadUrl(url)
            }
        }
        @JavascriptInterface fun home() { runOnUiThread { loginMode = false; captchaReturn = null; openApp("#/") } }
        @JavascriptInterface fun toast(msg: String) { runOnUiThread { Toast.makeText(this@MainActivity, msg, Toast.LENGTH_SHORT).show() } }

        @JavascriptInterface fun getSetting(key: String): Boolean =
            getSharedPreferences("settings", MODE_PRIVATE).getBoolean(key, key == "autoBookmark")
        @JavascriptInterface fun setSetting(key: String, value: Boolean) {
            if (trusted()) getSharedPreferences("settings", MODE_PRIVATE).edit().putBoolean(key, value).apply()
        }

        /** Stream einer Folge schon im Hintergrund suchen (Details/Startseite), damit „Abspielen“ sofort startet. */
        @JavascriptInterface fun prepareStream(id: String, ep: Int, lang: String) {
            if (!trusted() || !Regex("^\\d+$").matches(id) || !Regex("^[a-z]+$").matches(lang)) return
            runOnUiThread {
                val k = StreamCache.key(id, ep, lang)
                if (StreamCache.has(k) || preparingStream == k) return@runOnUiThread
                preparingStream = k
                val t0 = System.currentTimeMillis()
                streamPrefetcher.resolve(id, ep, lang, setBookmark = false) { r ->
                    if (preparingStream == k) preparingStream = null
                    DiagLog.d(this@MainActivity, "vorladen stream $k → ${r.state} in ${System.currentTimeMillis() - t0} ms")
                    if (r.state == "ok" && r.mp4 != null) StreamCache.put(k, r)
                }
            }
        }
        /** Sind überhaupt Proxer-Cookies vorhanden? (Ohne Cookies ist man sicher abgemeldet.) */
        @JavascriptInterface fun hasSession(): Boolean =
            !CookieManager.getInstance().getCookie("https://proxer.me/").isNullOrBlank()
        // ---- Profile (mehrere Proxer-Konten auf einem Gerät)
        @JavascriptInterface fun profiles(): String = if (trusted()) Profiles.json(this@MainActivity) else "[]"
        @JavascriptInterface fun profileId(): String = Profiles.current(this@MainActivity)
        @JavascriptInterface fun addProfile(name: String): String = if (trusted()) Profiles.add(this@MainActivity, name) else ""
        @JavascriptInterface fun renameProfile(id: String, name: String) { if (trusted()) Profiles.rename(this@MainActivity, id, name) }
        @JavascriptInterface fun updateProfile(id: String, name: String, avatar: String, color: String) { if (trusted()) Profiles.update(this@MainActivity, id, name, avatar, color) }
        @JavascriptInterface fun removeProfile(id: String): Boolean = trusted() && Profiles.remove(this@MainActivity, id)
        @JavascriptInterface fun switchProfile(id: String, hash: String) {
            if (!trusted()) return
            runOnUiThread {
                if (id == Profiles.current(this@MainActivity)) { openApp(hash); return@runOnUiThread }
                streamPrefetcher.cancel(); StreamCache.clear(); preparingStream = null
                runCatching { actions.destroy() }; actions = ProxerAction(this@MainActivity)
                Profiles.switchTo(this@MainActivity, id) {
                    history = History(this@MainActivity)
                    DiagLog.log("profil gewechselt → ${id.ifEmpty { "Profil 1" }}")
                    web.loadUrl("about:blank"); web.loadUrl(APP + hash)   // App frisch laden: kein Rest des alten Profils
                }
            }
        }
        // ---- Updates über GitHub Releases
        @JavascriptInterface fun checkUpdate() {
            if (!onApp) return
            Updater.check { r ->
                val js = if (r == null) "null" else JSONObject().put("version", r.version).put("apk", r.apk).put("notes", r.notes)
                    .put("newer", Updater.newer(r.version, BuildConfig.VERSION_NAME)).toString()
                runOnUiThread { if (onApp) web.evaluateJavascript("window.pfOnUpdate && pfOnUpdate($js)", null) }
            }
        }
        /** APK im Browser herunterladen (Android installiert sie danach). false = kein Browser, z. B. Fire TV. */
        @JavascriptInterface fun installUpdate(url: String): Boolean {
            if (!onApp || !url.startsWith("https://github.com/${BuildConfig.REPO}/releases/download/")) return false
            if (isTv) return false
            return runCatching {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true
            }.getOrDefault(false)
        }
        @JavascriptInterface fun lastProxerUrl(): String = DiagLog.lastProxerUrl
        @JavascriptInterface fun testBrowser(mobile: Boolean) {
            if (trusted()) runOnUiThread { ProxerTestActivity.start(this@MainActivity, DiagLog.lastProxerUrl, mobile) }
        }
        @JavascriptInterface fun clearLog() { if (trusted()) DiagLog.clear() }
        @JavascriptInterface fun diagnostics(extraUrlsJson: String) {
            if (!onApp) return
            val extra = runCatching {
                val a = org.json.JSONArray(extraUrlsJson); (0 until a.length()).map { a.getString(it) }
            }.getOrDefault(emptyList()).filter { Uri.parse(it).host?.endsWith("proxer.me") == true }
            runOnUiThread {
                Diagnostics.share(this@MainActivity, fetcher, extra) { msg ->
                    web.evaluateJavascript("window.pfDiagProgress && pfDiagProgress(${JSONObject.quote(msg)})", null)
                }
            }
        }
    }
}
