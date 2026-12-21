package de.kumome.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Lokaler Wiedergabe-Verlauf: pro Anime die zuletzt geschaute Folge + Minute.
 * Proxer selbst speichert im Lesezeichen nur die Folgennummer.
 */
class History(context: Context) {
    private val prefs = context.getSharedPreferences(Profiles.historyPrefs(context), Context.MODE_PRIVATE)

    data class Entry(
        val id: String,
        val title: String,
        val episode: Int,
        val lang: String,
        val position: Long,
        val duration: Long,
        val watched: Boolean,
        val updated: Long,
    ) {
        fun toJson(): JSONObject = JSONObject()
            .put("id", id).put("title", title).put("episode", episode).put("lang", lang)
            .put("position", position).put("duration", duration).put("watched", watched)
            .put("updated", updated)

        companion object {
            fun fromJson(o: JSONObject) = Entry(
                o.getString("id"), o.optString("title"), o.getInt("episode"), o.optString("lang", "gersub"),
                o.optLong("position"), o.optLong("duration"), o.optBoolean("watched"), o.optLong("updated"),
            )
        }
    }

    /** Positionen einzelner Folgen: Schlüssel "id/ep/lang" → ms */
    fun episodePosition(id: String, ep: Int, lang: String): Long =
        prefs.getLong("pos/$id/$ep/$lang", 0L)

    fun isWatched(id: String, ep: Int, lang: String): Boolean =
        prefs.getBoolean("done/$id/$ep/$lang", false)

    fun save(id: String, title: String, ep: Int, lang: String, position: Long, duration: Long, watched: Boolean) {
        val wasWatched = isWatched(id, ep, lang)
        val entry = Entry(id, title, ep, lang, position, duration, watched || wasWatched, System.currentTimeMillis())
        prefs.edit()
            .putLong("pos/$id/$ep/$lang", if (watched) 0L else position)
            .putBoolean("done/$id/$ep/$lang", watched || wasWatched)
            .putLong("dur/$id/$ep/$lang", duration)
            .putString("entry/$id", entry.toJson().toString())
            .apply()
    }

    fun remove(id: String) {
        val e = prefs.edit()
        prefs.all.keys.filter { it == "entry/$id" || it.startsWith("pos/$id/") || it.startsWith("done/$id/") || it.startsWith("dur/$id/") }
            .forEach { e.remove(it) }
        e.apply()
    }

    /** Zustand aller Folgen eines Anime: {"ep/lang": {"pos":ms,"dur":ms,"done":bool}} */
    fun episodeStates(id: String): String {
        val out = JSONObject()
        val all = prefs.all
        all.keys.filter { it.startsWith("pos/$id/") || it.startsWith("done/$id/") }.forEach { k ->
            val key = k.substringAfter("/$id/")
            val o = out.optJSONObject(key) ?: JSONObject().also { out.put(key, it) }
            o.put("pos", (all["pos/$id/$key"] as? Long) ?: 0L)
            o.put("dur", (all["dur/$id/$key"] as? Long) ?: 0L)
            o.put("done", (all["done/$id/$key"] as? Boolean) ?: false)
        }
        return out.toString()
    }

    fun all(): List<Entry> = prefs.all
        .filterKeys { it.startsWith("entry/") }
        .mapNotNull { runCatching { Entry.fromJson(JSONObject(it.value as String)) }.getOrNull() }
        .sortedByDescending { it.updated }

    fun allJson(): String = JSONArray(all().map { it.toJson() }).toString()
}
