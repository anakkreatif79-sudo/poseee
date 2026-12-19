package com.pisee.music

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/** Small Dynamic-Island-style now-playing pill. Requires the user's overlay permission. */
class FloatingIslandService : Service() {
    private var windowManager: WindowManager? = null
    private var islandView: View? = null
    private var title = "Pisee Music"
    private var artist = "Sedang diputar"
    private var playing = false

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            removeIsland()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }
        title = intent?.getStringExtra(EXTRA_TITLE)?.takeIf { it.isNotBlank() } ?: title
        artist = intent?.getStringExtra(EXTRA_ARTIST)?.takeIf { it.isNotBlank() } ?: artist
        playing = intent?.getBooleanExtra(EXTRA_PLAYING, playing) ?: playing

        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return START_NOT_STICKY
        }
        startAsForeground()
        showOrUpdateIsland()
        return START_STICKY
    }

    private fun startAsForeground() {
        val openIntent = PendingIntent.getActivity(
            this,
            7304,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(artist)
            .setContentIntent(openIntent)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun showOrUpdateIsland() {
        val manager = windowManager ?: return
        val text = "$title  ·  $artist"
        val existingText = islandView?.findViewWithTag<TextView>("pisee-island-text")
        if (existingText != null) {
            existingText.text = text
            return
        }

        val density = resources.displayMetrics.density
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((15 * density).toInt(), (9 * density).toInt(), (15 * density).toInt(), (9 * density).toInt())
            background = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = 40 * density
                setColor(Color.rgb(18, 18, 21))
                setStroke((1 * density).toInt(), Color.argb(50, 255, 255, 255))
            }
            elevation = 12 * density
        }
        val dot = TextView(this).apply {
            this.text = if (playing) "♫" else "Ⅱ"
            setTextColor(Color.rgb(250, 65, 95))
            textSize = 17f
            typeface = Typeface.DEFAULT_BOLD
        }
        val label = TextView(this).apply {
            tag = "pisee-island-text"
            this.text = text
            setTextColor(Color.WHITE)
            textSize = 11f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            maxLines = 1
            ellipsize = android.text.TextUtils.TruncateAt.END
            maxWidth = (230 * density).toInt()
            setPadding((9 * density).toInt(), 0, 0, 0)
        }
        container.addView(dot, LinearLayout.LayoutParams(-2, -2))
        container.addView(label, LinearLayout.LayoutParams(-2, -2))
        container.setOnClickListener {
            val open = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            startActivity(open)
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = (8 * density).toInt()
        }
        try {
            manager.addView(container, params)
            islandView = container
        } catch (_: Exception) {
            islandView = null
        }
    }

    private fun removeIsland() {
        val view = islandView ?: return
        try { windowManager?.removeView(view) } catch (_: Exception) {}
        islandView = null
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(CHANNEL_ID, "Pisee Dynamic Island", NotificationManager.IMPORTANCE_LOW)
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    override fun onDestroy() {
        removeIsland()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        const val ACTION_UPDATE = "com.pisee.music.island.UPDATE"
        const val ACTION_STOP = "com.pisee.music.island.STOP"
        const val EXTRA_TITLE = "island_title"
        const val EXTRA_ARTIST = "island_artist"
        const val EXTRA_PLAYING = "island_playing"
        private const val CHANNEL_ID = "pisee_dynamic_island"
        private const val NOTIFICATION_ID = 7302
    }
}
