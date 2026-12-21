package de.kumome.app

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Update-Prüfung über GitHub Releases (nur stabile Versionen, keine Vorabversionen).
 * Kein eigener Server: die App fragt einmal am Tag api.github.com. Installiert wird nicht von der App selbst
 * (keine Berechtigung „Apps installieren“), sondern über den Browser-Download, adb oder Obtainium.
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
}
