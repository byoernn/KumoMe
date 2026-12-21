package de.kumome.app

import android.content.Context
import android.webkit.WebSettings

/**
 * Proxer liefert Handys eine abgespeckte mobile Seite (ohne Season-Kalender, andere Stream-Ansicht).
 * Wir geben uns deshalb überall als Desktop-Chrome mit derselben Engine-Version aus.
 * Wichtig: überall derselbe UA, sonst passen Cloudflare-Cookies nicht.
 */
object Ua {
    @Volatile private var cached: String? = null

    fun desktop(context: Context): String = cached ?: run {
        val def = runCatching { WebSettings.getDefaultUserAgent(context) }.getOrDefault("")
        val chrome = Regex("""Chrome/([\d.]+)""").find(def)?.groupValues?.get(1) ?: "120.0.0.0"
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/$chrome Safari/537.36"
            .also { cached = it }
    }
}
