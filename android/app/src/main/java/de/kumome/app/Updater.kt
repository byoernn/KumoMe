package de.kumome.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Update-Prüfung über GitHub Releases (nur stabile Versionen, keine Vorabversionen).
 * Kein eigener Server: die App fragt einmal am Tag api.github.com und lädt die APK von github.com.
 */
object Updater {
    data class Release(val version: String, val apk: String, val notes: String, val page: String)

    /** Vergleich "1.2.0" / "1.2.0-build.57": Zahlenteile zuerst, eine Vorabversion ist älter als die fertige. */
    fun newer(remote: String, local: String): Boolean {
        fun parts(v: String) = v.trimStart('v').substringBefore('-').split('.').map { it.toIntOrNull() ?: 0 }
        val a = parts(remote); val b = parts(local)
        for (i in 0 until maxOf(a.size, b.size)) {
            val x = a.getOrElse(i) { 0 }; val y = b.getOrElse(i) { 0 }
            if (x != y) return x > y
        }
        return local.contains('-') && !remote.contains('-')
    }

    fun check(done: (Release?) -> Unit) = thread(name = "update-check") {
        val r = runCatching {
            val c = URL("https://api.github.com/repos/${BuildConfig.REPO}/releases/latest").openConnection() as HttpURLConnection
            c.connectTimeout = 10_000; c.readTimeout = 15_000
            c.setRequestProperty("Accept", "application/vnd.github+json")
            c.setRequestProperty("User-Agent", "KumoMe-App")
            if (c.responseCode != 200) { c.disconnect(); return@runCatching null }
            val o = JSONObject(c.inputStream.bufferedReader().use { it.readText() })
            val assets = o.optJSONArray("assets")
            var apk = ""
            if (assets != null) for (i in 0 until assets.length()) {
                val a = assets.getJSONObject(i)
                if (a.optString("name").endsWith(".apk")) { apk = a.optString("browser_download_url"); break }
            }
            val tag = o.optString("tag_name").trimStart('v')
            if (apk.isEmpty() || !Regex("^\\d+(\\.\\d+)*$").matches(tag) || !apk.startsWith("https://github.com/")) null
            else Release(tag, apk, o.optString("body").take(2000), o.optString("html_url"))
        }.getOrNull()
        done(r)
    }

    /** APK laden und den Android-Installer öffnen. progress: 0–100, -1 = Fehler. */
    fun install(act: Activity, url: String, progress: (Int) -> Unit) = thread(name = "update-download") {
        runCatching {
            // Bis Android 6 kann der Installer keine content://-Adressen lesen → öffentlicher App-Ordner
            val dir = if (Build.VERSION.SDK_INT < 24) act.getExternalFilesDir(null)!! else File(act.cacheDir, "updates").apply { mkdirs() }
            val f = File(dir, "KumoMe-update.apk")
            var u = URL(url); var c: HttpURLConnection
            var hops = 0
            while (true) {   // GitHub leitet auf objects.githubusercontent.com um
                c = u.openConnection() as HttpURLConnection
                c.instanceFollowRedirects = false; c.connectTimeout = 15_000; c.readTimeout = 30_000
                c.setRequestProperty("User-Agent", "KumoMe-App")
                if (c.responseCode in 300..399 && hops++ < 5) { u = URL(u, c.getHeaderField("Location")); c.disconnect(); continue }
                break
            }
            check(c.responseCode == 200) { "HTTP ${c.responseCode}" }
            val total = c.contentLengthLong
            var got = 0L; var last = -1
            c.inputStream.use { inp -> f.outputStream().use { out ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = inp.read(buf); if (n < 0) break
                    out.write(buf, 0, n); got += n
                    val p = if (total > 0) (got * 100 / total).toInt() else 0
                    if (p != last) { last = p; act.runOnUiThread { progress(p) } }
                }
            } }
            val uri = if (Build.VERSION.SDK_INT < 24) Uri.fromFile(f)
                else FileProvider.getUriForFile(act, act.packageName + ".files", f)
            act.runOnUiThread {
                progress(100)
                act.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
            }
        }.onFailure { DiagLog.log("update fehlgeschlagen: $it"); act.runOnUiThread { progress(-1) } }
    }
}
