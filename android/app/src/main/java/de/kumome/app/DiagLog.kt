package de.kumome.app

import android.content.Context

/**
 * Protokoll für den Diagnosemodus (Mehr → Diagnosemodus). Landet beim „Diagnose senden“
 * als Textdatei im Download-Ordner. Ohne Diagnosemodus wird nur der Player protokolliert.
 */
object DiagLog {
    private val buf = StringBuilder()
    @Volatile var lastProxerUrl: String = "https://proxer.me/"

    fun enabled(ctx: Context): Boolean =
        ctx.getSharedPreferences("settings", Context.MODE_PRIVATE).getBoolean("diagMode", false)

    fun log(msg: String) {
        val t = java.text.SimpleDateFormat("HH:mm:ss.SSS", java.util.Locale.GERMANY).format(java.util.Date())
        synchronized(buf) {
            buf.append(t).append(' ').append(msg).append('\n')
            if (buf.length > 400_000) buf.delete(0, 100_000)
        }
    }

    /** Nur im Diagnosemodus protokollieren. */
    fun d(ctx: Context, msg: String) { if (enabled(ctx)) log(msg) }

    fun text(): String = synchronized(buf) { buf.toString() }
    fun clear() = synchronized(buf) { buf.setLength(0) }
}
