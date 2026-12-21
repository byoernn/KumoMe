package de.kumome.app

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.*
import android.view.View
import android.view.animation.LinearInterpolator
import kotlin.math.*

/**
 * Intro beim ersten Öffnen einer Folge: Ein Theatervorhang verdeckt das Bild, der kleine Affenkönig
 * läuft von links herein, springt an ein Seil, schwingt herüber und zieht dabei den Vorhang zur Seite.
 * Alles auf dem Canvas gezeichnet – keine Videodatei, läuft auch auf dem Fire TV Stick flüssig.
 */
class IntroView(context: Context) : View(context) {
    private val d = resources.displayMetrics.density
    private var monkey: Bitmap? = null
    private var ax = 0.82f; private var ay = 0.29f     // Daumen der erhobenen Hand (relativ zum Bild)
    private var t = 0f                                // Zeit in ms
    private var anim: ValueAnimator? = null
    private var onDone: (() -> Unit)? = null
    private var releaseAt = Float.NaN                 // vorzeitiges Ende (Taste/Tipp)

    private val curtainPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rope = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFF7a5230.toInt(); strokeCap = Paint.Cap.ROUND; style = Paint.Style.STROKE }
    private val ropeHi = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x66ffe0b0; strokeCap = Paint.Cap.ROUND; style = Paint.Style.STROKE }

    fun setMonkey(res: Int, anchorY: Float) {
        monkey = BitmapFactory.decodeResource(resources, res); ay = anchorY
    }

    fun start(done: () -> Unit) {
        onDone = done; releaseAt = Float.NaN; t = 0f; visibility = VISIBLE; alpha = 1f
        anim?.cancel()
        anim = ValueAnimator.ofFloat(0f, TOTAL).apply {
            duration = TOTAL.toLong(); interpolator = LinearInterpolator()
            addUpdateListener { t = it.animatedValue as Float; invalidate() }
            addListener(object : android.animation.AnimatorListenerAdapter() {
                override fun onAnimationEnd(a: android.animation.Animator) { finishNow() }
            })
            start()
        }
    }

    /** Bühne vor dem Start: Vorhang zu, Seil hängt, noch kein Affenkönig. */
    fun showStage() { onDone = null; anim?.cancel(); anim = null; releaseAt = Float.NaN; t = 0f; alpha = 1f; visibility = VISIBLE; invalidate() }

    /** Überspringen: Vorhang zügig öffnen. */
    fun skip() {
        val a = anim ?: return
        if (t >= SWING_END) return
        a.removeAllListeners(); a.removeAllUpdateListeners(); a.cancel(); anim = null
        val from = t
        releaseAt = from
        anim = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = 450
            addUpdateListener { v -> t = TOTAL + 1; skipP = v.animatedValue as Float; invalidate() }
            addListener(object : android.animation.AnimatorListenerAdapter() {
                override fun onAnimationEnd(a: android.animation.Animator) { finishNow() }
            })
            start()
        }
    }
    private var skipP = 0f

    private fun finishNow() {
        val cb = onDone ?: return
        onDone = null; anim = null
        visibility = GONE
        cb()
    }

    fun cancel() { onDone = null; anim?.cancel(); anim = null; visibility = GONE }

    // ------------------------------------------------------------ Zeitachse (ms)
    companion object {
        const val WALK_END = 1300f
        const val JUMP_END = 1650f
        const val WIND_END = 2150f
        const val SWING_END = 3150f
        const val TOTAL = 3900f
        private fun ease(x: Float) = (if (x < .5f) 2 * x * x else 1 - (-2 * x + 2).pow(2) / 2)
        private fun clamp(x: Float) = x.coerceIn(0f, 1f)
    }

    override fun onDraw(c: Canvas) {
        val w = width.toFloat(); val h = height.toFloat()
        if (w <= 0) return
        val m = monkey
        val mh = h * 0.30f
        val mw = if (m != null) mh * m.width / m.height else mh * 0.8f
        val px = w * 0.5f; val py = -10 * d                  // Aufhängepunkt des Seils
        val len = h * 0.60f
        fun end(th: Float) = PointF(px + len * sin(th), py + len * cos(th))
        val thBack = Math.toRadians(-35.0).toFloat(); val thFwd = Math.toRadians(52.0).toFloat()
        val xStart = end(thBack).x; val xEnd = end(thFwd).x

        // ---------- Zustand berechnen
        var theta = 0f; var ropeLen = len
        var monkeyMode = 0              // 0 = laufen, 1 = am Seil, 2 = losgelassen
        var mx = 0f; var my = 0f; var rot = 0f
        var curtainLeft = 0f            // linke Kante des Vorhangs
        var fade = 1f                   // Deckkraft von Vorhang & Volant
        val floor = h - 24 * d
        when {
            !releaseAt.isNaN() -> {       // übersprungen: Vorhang flott zur Seite
                curtainLeft = w * 0.86f * ease(skipP); fade = 1 - skipP; monkeyMode = -1; ropeLen = len * (1 - skipP)
            }
            t < WALK_END -> {
                val p = t / WALK_END
                val ancX = px - 40 * d
                val bodyX = -mw + (ancX - mw * ax + mw) * ease(min(1f, p * 1.05f))
                val step = sin(p * PI.toFloat() * 7)
                mx = bodyX; my = floor - mh - abs(step) * 10 * d; rot = step * 5f
            }
            t < JUMP_END -> {
                val p = (t - WALK_END) / (JUMP_END - WALK_END)
                val sx = px - 40 * d; val sy = floor - mh + mh * ay
                val e = end(0f)
                val hx = sx + (e.x - sx) * p
                val hy = sy + (e.y - sy) * p - sin(p * PI.toFloat()) * 60 * d
                monkeyMode = 1; mx = hx; my = hy; rot = -10f * (1 - p)
                theta = 0f
            }
            t < WIND_END -> {
                val p = (t - JUMP_END) / (WIND_END - JUMP_END)
                theta = thBack * sin(p * PI.toFloat() / 2); monkeyMode = 1
            }
            t < SWING_END -> {
                val p = ease((t - WIND_END) / (SWING_END - WIND_END))
                theta = thBack + (thFwd - thBack) * p; monkeyMode = 1
                val ex = end(theta).x
                curtainLeft = clamp((ex - xStart) / (xEnd - xStart)) * w * 0.86f
            }
            else -> {
                val p = (t - SWING_END) / (TOTAL - SWING_END)
                curtainLeft = w * 0.86f
                theta = thFwd * (1 - p) * cos(p * 6f); ropeLen = len * (1 - ease(p))
                monkeyMode = 2
                val e = end(thFwd)
                mx = e.x + p * w * 0.45f; my = e.y - sin(p * PI.toFloat() * 0.9f) * h * 0.35f + p * p * h * 0.2f
                rot = thFwd * 57.3f * -1 + p * 360f
                fade = 1 - clamp((p - 0.25f) / 0.75f)
            }
        }

        // ---------- Vorhang (von der linken Kante bis zum rechten Rand gerafft)
        val cw = w - curtainLeft
        if (fade > 0f && cw > 1) {
            val folds = 9f
            val period = max(6 * d, cw / folds)
            curtainPaint.shader = LinearGradient(curtainLeft, 0f, curtainLeft + period, 0f,
                intArrayOf(0xFF4a0610.toInt(), 0xFF8e1222.toInt(), 0xFFc8283a.toInt(), 0xFF8e1222.toInt(), 0xFF4a0610.toInt()),
                null, Shader.TileMode.REPEAT)
            curtainPaint.alpha = (fade * 255).toInt()
            c.drawRect(curtainLeft, 0f, w, h, curtainPaint)
            // Schatten an der Vorderkante
            paint.shader = LinearGradient(curtainLeft, 0f, curtainLeft + 18 * d, 0f, (0x88000000).toInt(), 0, Shader.TileMode.CLAMP)
            paint.alpha = (fade * 255).toInt(); c.drawRect(curtainLeft, 0f, curtainLeft + 18 * d, h, paint); paint.shader = null
            // goldene Borte unten
            paint.color = 0xFFd9a520.toInt(); paint.alpha = (fade * 255).toInt()
            c.drawRect(curtainLeft, h - 16 * d, w, h - 10 * d, paint)
            paint.strokeWidth = 2 * d
            var fx = curtainLeft + 4 * d
            while (fx < w) { c.drawLine(fx, h - 10 * d, fx, h - 2 * d, paint); fx += 6 * d }
            // Volant oben mit Bögen
            val vh = 34 * d
            paint.color = 0xFF6e0a18.toInt(); paint.alpha = (fade * 255).toInt()
            c.drawRect(0f, 0f, w, vh, paint)
            val n = max(4, (w / (90 * d)).toInt()); val bw = w / n
            for (i in 0 until n) c.drawArc(i * bw, vh - 16 * d, (i + 1) * bw, vh + 16 * d, 0f, 180f, true, paint)
            paint.color = 0xFFd9a520.toInt(); paint.alpha = (fade * 255).toInt(); paint.style = Paint.Style.STROKE; paint.strokeWidth = 3 * d
            for (i in 0 until n) c.drawArc(i * bw, vh - 16 * d, (i + 1) * bw, vh + 16 * d, 0f, 180f, false, paint)
            paint.style = Paint.Style.FILL
        }

        // ---------- Seil
        if (ropeLen > 4 * d) {
            val ropeTh = if (t < JUMP_END && releaseAt.isNaN()) sin(t / 400f) * 0.05f else theta
            val ex = px + ropeLen * sin(ropeTh); val ey = py + ropeLen * cos(ropeTh)
            rope.strokeWidth = 6 * d; ropeHi.strokeWidth = 2 * d
            c.drawLine(px, py, ex, ey, rope); c.drawLine(px - 1 * d, py, ex - 1 * d, ey, ropeHi)
        }

        // ---------- Affenkönig
        if (m == null || monkeyMode == -1) return
        val dst = RectF()
        c.save()
        when (monkeyMode) {
            0 -> {
                c.rotate(rot, mx + mw / 2, my + mh)
                dst.set(mx, my, mx + mw, my + mh)
            }
            1 -> {
                val (hx, hy) = if (t < JUMP_END) Pair(mx, my) else end(theta).let { Pair(it.x, it.y) }
                c.rotate(if (t < JUMP_END) rot else -theta * 57.2958f, hx, hy)
                dst.set(hx - mw * ax, hy - mh * ay, hx - mw * ax + mw, hy - mh * ay + mh)
            }
            else -> {
                c.rotate(rot, mx, my)
                dst.set(mx - mw * ax, my - mh * ay, mx - mw * ax + mw, my - mh * ay + mh)
            }
        }
        c.drawBitmap(m, null, dst, paint.apply { alpha = 255; shader = null })
        c.restore()
    }
}
