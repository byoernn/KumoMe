package de.kumome.app

import android.content.Context
import android.webkit.CookieManager
import org.json.JSONArray
import org.json.JSONObject

/**
 * Mehrere Proxer-Konten auf einem Gerät (z. B. Familie). Jedes Profil hat eigene Proxer-Cookies
 * (also eine eigene Anmeldung), einen eigenen Verlauf und eigene App-Daten.
 * Das erste Profil hat die Kennung "" – so bleiben die Daten aus der Zeit vor den Profilen erhalten.
 */
object Profiles {
    data class Profile(val id: String, val name: String, val color: String, val avatar: String = "")

    private val COLORS = listOf("#5aa9ff", "#ff8cc0", "#7fd88a", "#b79bff", "#ff9a1f", "#ff8a65")
    private fun prefs(c: Context) = c.getSharedPreferences("profiles", Context.MODE_PRIVATE)

    fun list(c: Context): List<Profile> {
        val raw = prefs(c).getString("list", null) ?: return listOf(Profile("", "Profil 1", COLORS[0]))
        val a = JSONArray(raw)
        return (0 until a.length()).map { a.getJSONObject(it).let { o -> Profile(o.getString("id"), o.getString("name"), o.optString("color", COLORS[0]), o.optString("avatar", "")) } }
    }

    private fun save(c: Context, l: List<Profile>) {
        val a = JSONArray(); l.forEach { a.put(JSONObject().put("id", it.id).put("name", it.name).put("color", it.color).put("avatar", it.avatar)) }
        prefs(c).edit().putString("list", a.toString()).apply()
    }

    fun current(c: Context): String = prefs(c).getString("current", "") ?: ""

    fun json(c: Context): String {
        val a = JSONArray(); val cur = current(c)
        list(c).forEach { a.put(JSONObject().put("id", it.id).put("name", it.name).put("color", it.color).put("avatar", it.avatar).put("current", it.id == cur)) }
        return a.toString()
    }

    fun add(c: Context, name: String): String {
        val l = list(c)
        val id = "p" + System.currentTimeMillis().toString(36)
        save(c, l + Profile(id, name.trim().take(24).ifEmpty { "Profil ${l.size + 1}" }, COLORS[l.size % COLORS.size]))
        return id
    }

    fun rename(c: Context, id: String, name: String) {
        save(c, list(c).map { if (it.id == id) it.copy(name = name.trim().take(24).ifEmpty { it.name }) else it })
    }

    /** Name, Profilbild ("figur.deko") und Farbe ändern. */
    fun update(c: Context, id: String, name: String, avatar: String, color: String) {
        val av = avatar.takeIf { Regex("^[a-z]*(\\.[a-z]*)?$").matches(it) } ?: ""
        val col = color.takeIf { Regex("^#[0-9a-fA-F]{6}$").matches(it) }
        save(c, list(c).map { if (it.id == id) it.copy(name = name.trim().take(24).ifEmpty { it.name }, avatar = av, color = col ?: it.color) else it })
    }

    /** Nur ein anderes als das aktuelle Profil kann gelöscht werden. */
    fun remove(c: Context, id: String): Boolean {
        val l = list(c)
        if (id == current(c) || l.size < 2 || l.none { it.id == id }) return false
        save(c, l.filter { it.id != id })
        prefs(c).edit().remove("jar_$id").apply()
        c.getSharedPreferences(historyPrefs(id), Context.MODE_PRIVATE).edit().clear().apply()
        return true
    }

    fun historyPrefs(id: String) = if (id.isEmpty()) "history" else "history_$id"
    fun historyPrefs(c: Context) = historyPrefs(current(c))

    /** Anmeldung wechseln: Cookies des aktuellen Profils sichern, die des Zielprofils einsetzen. */
    fun switchTo(c: Context, id: String, done: () -> Unit) {
        if (list(c).none { it.id == id }) { done(); return }
        val cm = CookieManager.getInstance()
        val cur = current(c)
        prefs(c).edit().putString("jar_$cur", cm.getCookie("https://proxer.me/") ?: "").putString("current", id).apply()
        if (prefs(c).getString("list", null) == null) save(c, list(c))   // Profilliste erstmals festschreiben
        val jar = prefs(c).getString("jar_$id", "") ?: ""
        cm.removeAllCookies {
            jar.split(";").map { it.trim() }.filter { it.contains('=') }.forEach { pair ->
                // Ablaufdatum kennt getCookie nicht – ein Jahr gültig, Proxer erneuert sie ohnehin
                cm.setCookie("https://proxer.me", "$pair; Domain=proxer.me; Path=/; Max-Age=31536000; Secure")
            }
            cm.flush()
            done()
        }
    }
}
