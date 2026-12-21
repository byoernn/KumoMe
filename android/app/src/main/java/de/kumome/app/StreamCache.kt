package de.kumome.app

/**
 * Im Hintergrund gefundene Streams (z. B. beim Öffnen der Details), damit „Abspielen“ sofort startet.
 * Proxers Stream-Links gelten etwa 3 Stunden – wir nutzen sie höchstens 45 Minuten.
 */
object StreamCache {
    private const val MAX_AGE = 45 * 60_000L
    private val map = HashMap<String, Pair<StreamResolver.Result, Long>>()
    fun key(id: String, ep: Int, lang: String) = "$id/$ep/$lang"
    @Synchronized fun clear() = map.clear()
    @Synchronized fun put(k: String, r: StreamResolver.Result) { map[k] = r to System.currentTimeMillis() }
    @Synchronized fun has(k: String) = map[k]?.let { System.currentTimeMillis() - it.second < MAX_AGE } == true
    /** Einmalig verwenden: danach neu suchen (frischer Link für ein erneutes Abspielen). */
    @Synchronized fun take(k: String): StreamResolver.Result? {
        val (r, t) = map.remove(k) ?: return null
        return r.takeIf { System.currentTimeMillis() - t < MAX_AGE }
    }
}
