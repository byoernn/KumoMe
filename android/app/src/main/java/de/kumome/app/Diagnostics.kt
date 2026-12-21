package de.kumome.app

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.content.FileProvider
import java.io.File
import java.util.concurrent.Executors
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * Sammelt die Proxer-Seiten, die die App auswertet, in einer ZIP-Datei und öffnet das Teilen-Menü.
 * Damit lässt sich die Erkennung an Proxers echten Seitenaufbau anpassen.
 */
object Diagnostics {

    fun share(activity: Activity, fetcher: PageFetcher, extraUrls: List<String>, onProgress: (String) -> Unit) {
        val main = Handler(Looper.getMainLooper())
        Executors.newSingleThreadExecutor().execute {
            val urls = (listOf(
                "https://proxer.me/",
                "https://proxer.me/ucp?s=reminder",
                "https://proxer.me/calendar",
                "https://proxer.me/season",
                "https://proxer.me/anime",
                "https://proxer.me/search",
                "https://proxer.me/search?s=search&name=one&typ=all-anime",
            ) + extraUrls).distinct()
            val dir = File(activity.cacheDir, "diag").apply { mkdirs() }
            val zip = File(dir, "kumome-diagnose.zip")
            ZipOutputStream(zip.outputStream()).use { z ->
                val info = buildString {
                    appendLine("KumoMe ${BuildConfig.VERSION_NAME}")
                    appendLine("Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT}), ${Build.MANUFACTURER} ${Build.MODEL}")
                    appendLine("UA: ${Ua.desktop(activity)}")
                }
                z.putNextEntry(ZipEntry("info.txt")); z.write(info.toByteArray()); z.closeEntry()
                urls.forEachIndexed { i, url ->
                    main.post { onProgress("Lade ${i + 1}/${urls.size} …") }
                    val page = runCatching { fetcher.http(url) }.getOrElse { PageFetcher.Page(0, url, "Fehler: $it") }
                    val name = "%02d_%s.html".format(i + 1, url.removePrefix("https://proxer.me/").replace(Regex("[^A-Za-z0-9]+"), "_").trim('_').ifEmpty { "start" }.take(60))
                    z.putNextEntry(ZipEntry(name))
                    z.write("<!-- ${page.status} ${page.url} -->\n${page.html}".toByteArray())
                    z.closeEntry()
                }
                // Lesezeichen zusätzlich mit ausgeführtem JavaScript (falls Proxer die Liste nachlädt)
                main.post { onProgress("Lade Lesezeichen im Browser …") }
                val latch = java.util.concurrent.CountDownLatch(1)
                var rendered = ""
                main.post { fetcher.rendered("https://proxer.me/ucp?s=reminder") { p -> rendered = "<!-- ${p.status} ${p.url} -->\n${p.html}"; latch.countDown() } }
                latch.await(25, java.util.concurrent.TimeUnit.SECONDS)
                z.putNextEntry(ZipEntry("lesezeichen_gerendert.html")); z.write(rendered.toByteArray()); z.closeEntry()
                val plog = DiagLog.text()
                if (plog.isNotEmpty()) {
                    z.putNextEntry(ZipEntry("protokoll.txt")); z.write(plog.toByteArray()); z.closeEntry()
                }
                if (StreamResolver.lastDebug.isNotEmpty()) {
                    z.putNextEntry(ZipEntry("letzte_folgenseite_im_player.html"))
                    z.write(StreamResolver.lastDebug.toByteArray()); z.closeEntry()
                }
            }
            val stamp = java.text.SimpleDateFormat("yyyyMMdd-HHmmss", java.util.Locale.GERMANY).format(java.util.Date())
            val saved = runCatching { saveToDownloads(activity, zip, "kumome-diagnose-$stamp.zip", "application/zip") }.getOrNull()
            val plog = DiagLog.text()
            if (plog.isNotEmpty()) runCatching { saveToDownloads(activity, plog.toByteArray(), "kumome-protokoll-$stamp.txt", "text/plain") }
            main.post {
                onProgress("")
                val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.files", zip)
                val send = Intent(Intent.ACTION_SEND).setType("application/zip")
                    .putExtra(Intent.EXTRA_STREAM, uri)
                    .putExtra(Intent.EXTRA_SUBJECT, "KumoMe Diagnose")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                val share = { activity.startActivity(Intent.createChooser(send, "Diagnose teilen")) }
                if (saved == null) { share(); return@post }
                android.app.AlertDialog.Builder(activity)
                    .setTitle("Diagnose gespeichert")
                    .setMessage("Die Datei liegt unter:\n$saved" + (if (plog.isNotEmpty()) "\n\nDas Protokoll liegt zusätzlich als kumome-protokoll-$stamp.txt daneben." else ""))
                    .setPositiveButton("OK", null)
                    .setNeutralButton("Teilen") { _, _ -> share() }
                    .show()
            }
        }
    }

    private fun saveToDownloads(activity: Activity, file: File, name: String, mime: String): String =
        saveToDownloads(activity, file.readBytes(), name, mime)

    /** Legt die Datei im öffentlichen Download-Ordner ab (ab Android 10 ohne Berechtigung). */
    private fun saveToDownloads(activity: Activity, data: ByteArray, name: String, mime: String): String {
        if (Build.VERSION.SDK_INT >= 29) {
            val values = android.content.ContentValues().apply {
                put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime)
                put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS)
            }
            val r = activity.contentResolver
            val uri = r.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)!!
            r.openOutputStream(uri)!!.use { it.write(data) }
            return "Downloads/$name"
        }
        // Ältere Geräte (z. B. Fire OS 5–7): app-eigener Download-Ordner, ohne Berechtigung
        val dir = activity.getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS) ?: error("kein Speicher")
        val f = File(dir, name); f.writeBytes(data)
        return f.absolutePath
    }
}
