package com.pisee.music

import android.Manifest
import android.app.Activity
import android.app.Dialog
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.mediarouter.app.MediaRouteButton
import com.google.android.gms.cast.framework.CastButtonFactory
import com.google.android.gms.cast.framework.CastContext
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoView
import org.mozilla.geckoview.MediaSession
import org.mozilla.geckoview.WebExtension
import org.mozilla.geckoview.WebExtensionController

class MainActivity : Activity() {

    private lateinit var runtime: GeckoRuntime
    private lateinit var session: GeckoSession
    private lateinit var geckoView: GeckoView
    private var currentMediaSession: MediaSession? = null
    private var isPlaying = false
    private var currentTitle = "Pisee"
    private var currentArtist = "Pisee"
    private var receiverRegistered = false
    private var canGoBack = false
    private var islandEnabled = false

    // Safety net: the music page must never depend on extension setup finishing.
    private val mainHandler = Handler(Looper.getMainLooper())
    private var musicPageRequested = false
    private var musicPageOpenedByFallback = false
    private var lastSessionRecoveryAt = 0L
    private val loadFallback = Runnable {
        if (!musicPageRequested && ::session.isInitialized && !isFinishing) {
            Log.w(TAG, "Extension setup is taking too long; opening the music page without waiting")
            musicPageRequested = true
            musicPageOpenedByFallback = true
            session.loadUri(START_URL)
        }
    }

    private val mediaControlReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.getStringExtra(PlaybackService.EXTRA_CONTROL)) {
                PlaybackService.ACTION_PLAY -> currentMediaSession?.play()
                PlaybackService.ACTION_PAUSE -> currentMediaSession?.pause()
                PlaybackService.ACTION_NEXT -> currentMediaSession?.nextTrack()
                PlaybackService.ACTION_PREVIOUS -> currentMediaSession?.previousTrack()
                PlaybackService.ACTION_STOP -> currentMediaSession?.stop()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        installCrashLogger()
        enterImmersiveMode()
        islandEnabled = getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getBoolean(PREF_ISLAND_ENABLED, false)
        requestNotificationPermissionIfNeeded()
        requestAudioPermissionIfNeeded()
        registerMediaReceiver()
        try {
            CastContext.getSharedInstance(applicationContext)
        } catch (error: Exception) {
            Log.w(TAG, "Google Cast framework could not initialize on this device", error)
        }

        val root = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(android.graphics.Color.BLACK)
        }

        geckoView = GeckoView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }
        root.addView(geckoView)
        setContentView(root)

        val runtimeSettings = GeckoRuntimeSettings.Builder().build()
        // GeckoRuntime is process-wide and cannot be restarted once shut down, so it is
        // created once and reused whenever the activity is opened again.
        runtime = sharedRuntime ?: GeckoRuntime.create(applicationContext, runtimeSettings)
            .also { sharedRuntime = it }
        session = GeckoSession()
        configureMediaSession()
        session.setNavigationDelegate(object : GeckoSession.NavigationDelegate {
            override fun onCanGoBack(session: GeckoSession, canGoBack: Boolean) {
                this@MainActivity.canGoBack = canGoBack
            }
        })
        session.setContentDelegate(object : GeckoSession.ContentDelegate {
            override fun onCrash(session: GeckoSession) {
                recoverGeckoSession("crash")
            }

            override fun onKill(session: GeckoSession) {
                recoverGeckoSession("kill")
            }
        })
        // Songs opened from the Pisee screens start right after a page load, so autoplay must be
        // allowed for the music site (otherwise the player waits for an extra tap).
        session.setPermissionDelegate(object : GeckoSession.PermissionDelegate {
            override fun onContentPermissionRequest(
                session: GeckoSession,
                perm: GeckoSession.PermissionDelegate.ContentPermission
            ): GeckoResult<Int>? {
                val autoplay = perm.permission == GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_AUDIBLE ||
                    perm.permission == GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_INAUDIBLE
                val value = if (autoplay && perm.uri.startsWith("https://music.youtube.com")) {
                    GeckoSession.PermissionDelegate.ContentPermission.VALUE_ALLOW
                } else {
                    GeckoSession.PermissionDelegate.ContentPermission.VALUE_PROMPT
                }
                return GeckoResult.fromValue(value)
            }
        })
        session.open(runtime)
        geckoView.setSession(session)

        installExtensionsThenOpenMusic()
        mainHandler.postDelayed(loadFallback, MUSIC_PAGE_FALLBACK_DELAY_MS)


    }


    @Deprecated("Deprecated in Android API; retained for a minimal fullscreen activity")
    override fun onBackPressed() {
        if (::session.isInitialized) {
            if (canGoBack) {
                session.goBack()
            } else {
                moveTaskToBack(true)
            }
        } else {
            super.onBackPressed()
        }
    }

    private fun configureMediaSession() {
        session.setMediaSessionDelegate(object : MediaSession.Delegate {
            override fun onActivated(session: GeckoSession, mediaSession: MediaSession) {
                currentMediaSession = mediaSession
                startPlaybackService()
                updateIslandService()
            }

            override fun onDeactivated(session: GeckoSession, mediaSession: MediaSession) {
                if (currentMediaSession === mediaSession) {
                    currentMediaSession = null
                }
            }

            override fun onPlay(session: GeckoSession, mediaSession: MediaSession) {
                isPlaying = true
                updatePlaybackService()
                updateIslandService()
            }

            override fun onPause(session: GeckoSession, mediaSession: MediaSession) {
                isPlaying = false
                updatePlaybackService()
                updateIslandService()
            }

            override fun onStop(session: GeckoSession, mediaSession: MediaSession) {
                isPlaying = false
                updatePlaybackService()
                updateIslandService()
            }

            override fun onMetadata(
                session: GeckoSession,
                mediaSession: MediaSession,
                meta: MediaSession.Metadata
            ) {
                currentTitle = meta.title?.takeIf { it.isNotBlank() } ?: "Pisee"
                currentArtist = meta.artist?.takeIf { it.isNotBlank() } ?: "Pisee"
                updatePlaybackService()
                updateIslandService()
            }
        })
    }

    private fun installExtensionsThenOpenMusic() {
        val controller: WebExtensionController = runtime.getWebExtensionController()
        val uiExtensionUri = "resource://android/assets/pisee_apple_ui/"

        controller.ensureBuiltIn(uiExtensionUri, UI_EXTENSION_ID).accept(
            { extension ->
                Log.i(TAG, "Pisee UI extension installed")
                try {
                    extension?.let { connectNativeBridge(it) }
                } catch (error: Exception) {
                    Log.e(TAG, "Could not connect the Pisee native bridge", error)
                }
                openMusicPage()
                installUBlockThenOpen(controller)
            },
            { error ->
                Log.e(TAG, "Could not install Pisee UI extension", error)
                openMusicPage()
                installUBlockThenOpen(controller)
            }
        )
    }

    private fun installUBlockThenOpen(controller: WebExtensionController) {
        val bundledVersion = try {
            assets.open(UBLOCK_VERSION_ASSET).bufferedReader().use { it.readText().trim() }
        } catch (error: Exception) {
            Log.w(TAG, "uBlock Origin XPI is missing. Build through GitHub Actions to bundle it.", error)
            openMusicPage()
            return
        }

        val xpiExists = try {
            assets.open("ublock_origin.xpi").use { it.read() >= 0 }
        } catch (_: Exception) {
            false
        }
        if (!xpiExists || bundledVersion.isBlank()) {
            Log.w(TAG, "uBlock Origin package or version metadata is missing.")
            openMusicPage()
            return
        }

        // Only the official uBlock Origin extension ID is approved here.
        // GeckoView validates the Mozilla signature on the bundled Firefox XPI.
        controller.setPromptDelegate(object : WebExtensionController.PromptDelegate {
            override fun onInstallPromptRequest(
                extension: WebExtension,
                permissions: Array<String>,
                origins: Array<String>,
                dataCollectionPermissions: Array<String>
            ): GeckoResult<WebExtension.PermissionPromptResponse> {
                val isOfficialUBlock = extension.id == UBLOCK_EXTENSION_ID
                return GeckoResult.fromValue(
                    WebExtension.PermissionPromptResponse(
                        isOfficialUBlock,
                        false,
                        false
                    )
                )
            }
        })

        controller.list().accept(
            { installedExtensions ->
                val installedUBlock = installedExtensions?.firstOrNull {
                    it.id == UBLOCK_EXTENSION_ID
                }

                if (installedUBlock?.metaData?.version == bundledVersion) {
                    Log.i(TAG, "uBlock Origin ${bundledVersion} is already installed")
                    openMusicPage()
                } else if (installedUBlock != null) {
                    controller.uninstall(installedUBlock).accept(
                        {
                            installBundledUBlock(controller, bundledVersion)
                        },
                        { error ->
                            Log.e(TAG, "Could not replace the previous uBlock Origin version", error)
                            openMusicPage()
                        }
                    )
                } else {
                    installBundledUBlock(controller, bundledVersion)
                }
            },
            { error ->
                Log.e(TAG, "Could not list installed extensions", error)
                installBundledUBlock(controller, bundledVersion)
            }
        )
    }

    private fun installBundledUBlock(controller: WebExtensionController, version: String) {
        controller.install(UBLOCK_XPI_URI).accept(
            {
                Log.i(TAG, "uBlock Origin ${version} installed from the official signed XPI")
                openMusicPage()
            },
            { error ->
                Log.e(TAG, "Could not install the official uBlock Origin XPI", error)
                openMusicPage()
            }
        )
    }

    private fun connectNativeBridge(extension: WebExtension) {
        extension.setMessageDelegate(object : WebExtension.MessageDelegate {
            override fun onMessage(
                nativeApp: String,
                message: Any,
                sender: WebExtension.MessageSender
            ): GeckoResult<Any>? {
                val payload = message as? Map<*, *> ?: return GeckoResult.fromValue(
                    mapOf("ok" to false, "error" to "Pesan native tidak valid.")
                )
                val action = payload["action"]?.toString().orEmpty()
                val result = when (action) {
                    "toggle-dynamic-island" -> toggleDynamicIsland()
                    "get-dynamic-island-status" -> mapOf("ok" to true, "enabled" to islandEnabled)
                    "open-cast-picker" -> {
                        runOnUiThread { showCastPicker() }
                        mapOf("ok" to true, "message" to "Pemilih perangkat Cast dibuka.")
                    }
                    "open-shazam" -> openShazam()
                    else -> mapOf("ok" to false, "error" to "Aksi tidak dikenal.")
                }
                return GeckoResult.fromValue(result)
            }
        }, NATIVE_APP_NAME)
    }

    private fun toggleDynamicIsland(): Map<String, Any> {
        if (!Settings.canDrawOverlays(this)) {
            runOnUiThread {
                try {
                    startActivity(
                        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))
                    )
                } catch (error: Exception) {
                    Log.e(TAG, "Could not open overlay permission settings", error)
                }
            }
            return mapOf("ok" to false, "permissionRequired" to true)
        }

        islandEnabled = !islandEnabled
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
            .putBoolean(PREF_ISLAND_ENABLED, islandEnabled)
            .apply()
        runOnUiThread {
            if (islandEnabled) startIslandService() else stopIslandService()
        }
        return mapOf("ok" to true, "enabled" to islandEnabled)
    }

    private fun startIslandService() {
        val intent = Intent(this, FloatingIslandService::class.java).apply {
            action = FloatingIslandService.ACTION_UPDATE
            putExtra(FloatingIslandService.EXTRA_TITLE, currentTitle)
            putExtra(FloatingIslandService.EXTRA_ARTIST, currentArtist)
            putExtra(FloatingIslandService.EXTRA_PLAYING, isPlaying)
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ContextCompat.startForegroundService(this, intent)
            } else {
                startService(intent)
            }
        } catch (error: Exception) {
            Log.e(TAG, "Could not start Dynamic Island service", error)
        }
    }

    private fun updateIslandService() {
        if (!islandEnabled || !Settings.canDrawOverlays(this)) return
        startIslandService()
    }

    private fun stopIslandService() {
        stopService(Intent(this, FloatingIslandService::class.java).apply {
            action = FloatingIslandService.ACTION_STOP
        })
    }

    private fun showCastPicker() {
        try {
            val density = resources.displayMetrics.density
            val layout = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = android.view.Gravity.CENTER
                setPadding((22 * density).toInt(), (18 * density).toInt(), (22 * density).toInt(), (18 * density).toInt())
                setBackgroundColor(Color.WHITE)
            }
            layout.addView(TextView(this).apply {
                text = "Perangkat Google Cast"
                textSize = 16f
                setTextColor(Color.BLACK)
                gravity = android.view.Gravity.CENTER
                setPadding(0, 0, 0, (14 * density).toInt())
            })
            val routeButton = MediaRouteButton(this)
            routeButton.contentDescription = "Pilih perangkat Google Cast"
            CastButtonFactory.setUpMediaRouteButton(this, routeButton)
            layout.addView(routeButton, LinearLayout.LayoutParams((64 * density).toInt(), (64 * density).toInt()))
            layout.addView(TextView(this).apply {
                text = "Ketuk ikon untuk mencari TV atau speaker yang tersedia."
                textSize = 11f
                setTextColor(Color.DKGRAY)
                gravity = android.view.Gravity.CENTER
                setPadding(0, (12 * density).toInt(), 0, 0)
            })
            Dialog(this).apply {
                setContentView(layout)
                window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
                show()
                window?.setLayout((280 * density).toInt(), -2)
            }
        } catch (error: Exception) {
            Log.e(TAG, "Google Cast is not available", error)
        }
    }

    private fun openShazam(): Map<String, Any> {
        val appIntent = Intent(Intent.ACTION_VIEW, Uri.parse("shazam://recognize"))
        val webIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.shazam.com/"))
        val selectedIntent = when {
            appIntent.resolveActivity(packageManager) != null -> appIntent
            webIntent.resolveActivity(packageManager) != null -> webIntent
            else -> return mapOf("ok" to false, "error" to "Tidak ada aplikasi atau browser untuk membuka Shazam.")
        }
        return try {
            runOnUiThread { startActivity(selectedIntent) }
            mapOf(
                "ok" to true,
                "target" to if (selectedIntent === appIntent) "app" else "web",
                "message" to "Permintaan membuka Shazam dikirim ke Android."
            )
        } catch (error: Exception) {
            Log.e(TAG, "Shazam could not be launched", error)
            mapOf("ok" to false, "error" to "Shazam tidak dapat dibuka: ${error.message ?: "kesalahan Android"}")
        }
    }

    private fun openMusicPage() {
        runOnUiThread {
            if (!::session.isInitialized || isFinishing) return@runOnUiThread
            if (!musicPageRequested) {
                musicPageRequested = true
                session.loadUri(START_URL)
            } else if (musicPageOpenedByFallback) {
                // The page was opened early by the safety net; reload once so the
                // extensions that finished installing afterwards are applied.
                musicPageOpenedByFallback = false
                session.reload()
            }
        }
    }

    /** Writes to Android/data/com.pisee.music/files/pisee-crash.log so crashes can be diagnosed. */
    private fun writeLog(message: String) {
        try {
            val dir = getExternalFilesDir(null) ?: filesDir
            val file = java.io.File(dir, "pisee-crash.log")
            if (file.length() > 200_000) file.writeText("")
            val stamp = java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss", java.util.Locale.US).format(java.util.Date())
            file.appendText("[$stamp] $message\n")
        } catch (ignored: Exception) {
            // Logging must never crash the app.
        }
    }

    private fun installCrashLogger() {
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            writeLog("CRASH on ${thread.name}: ${Log.getStackTraceString(error)}")
            previous?.uncaughtException(thread, error)
        }
    }

    private fun recoverGeckoSession(reason: String) {
        Log.w(TAG, "Gecko content process ended ($reason); reopening the session")
        writeLog("Gecko content process ended ($reason)")
        if (!::session.isInitialized || !::runtime.isInitialized || isFinishing) return
        // Avoid a tight crash loop, but still allow recovery after later kills.
        val now = SystemClock.elapsedRealtime()
        if (lastSessionRecoveryAt != 0L && now - lastSessionRecoveryAt < MIN_RECOVERY_INTERVAL_MS) return
        lastSessionRecoveryAt = now
        session.open(runtime)
        session.loadUri(START_URL)
    }

    private fun startPlaybackService() {
        val intent = Intent(this, PlaybackService::class.java).apply {
            action = PlaybackService.ACTION_UPDATE
            putExtra(PlaybackService.EXTRA_TITLE, currentTitle)
            putExtra(PlaybackService.EXTRA_ARTIST, currentArtist)
            putExtra(PlaybackService.EXTRA_PLAYING, isPlaying)
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ContextCompat.startForegroundService(this, intent)
            } else {
                startService(intent)
            }
        } catch (error: Exception) {
            Log.e(TAG, "Could not start media foreground service", error)
        }
    }

    private fun updatePlaybackService() {
        if (!::session.isInitialized) return
        val intent = Intent(this, PlaybackService::class.java).apply {
            action = PlaybackService.ACTION_UPDATE
            putExtra(PlaybackService.EXTRA_TITLE, currentTitle)
            putExtra(PlaybackService.EXTRA_ARTIST, currentArtist)
            putExtra(PlaybackService.EXTRA_PLAYING, isPlaying)
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ContextCompat.startForegroundService(this, intent)
            } else {
                startService(intent)
            }
        } catch (error: Exception) {
            Log.e(TAG, "Could not update media notification", error)
        }
    }

    private fun registerMediaReceiver() {
        val filter = IntentFilter(PlaybackService.ACTION_CONTROL_BROADCAST)
        ContextCompat.registerReceiver(
            this,
            mediaControlReceiver,
            filter,
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
        receiverRegistered = true
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST_NOTIFICATIONS)
        }
    }

    private fun requestAudioPermissionIfNeeded() {
        val permission = if (Build.VERSION.SDK_INT >= 33) {
            Manifest.permission.READ_MEDIA_AUDIO
        } else {
            Manifest.permission.READ_EXTERNAL_STORAGE
        }
        if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(permission), REQUEST_AUDIO_LIBRARY)
        }
    }

    private fun enterImmersiveMode() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.hide(WindowInsetsCompat.Type.systemBars())
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enterImmersiveMode()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(loadFallback)
        if (receiverRegistered) {
            try {
                unregisterReceiver(mediaControlReceiver)
            } catch (error: IllegalArgumentException) {
                Log.w(TAG, "Media receiver was already unregistered", error)
            }
        }
        if (::session.isInitialized) {
            session.close()
        }
        // Do not call runtime.shutdown(): it permanently stops Gecko for this process,
        // which leaves a blank screen the next time the app is opened.
        super.onDestroy()
    }

    companion object {
        private const val TAG = "Pisee"
        private const val START_URL = "https://music.youtube.com/"
        private const val UI_EXTENSION_ID = "pisee-ui@pisee.music"
        private const val UBLOCK_EXTENSION_ID = "uBlock0@raymondhill.net"
        private const val UBLOCK_XPI_URI = "resource://android/assets/ublock_origin.xpi"
        private const val UBLOCK_VERSION_ASSET = "ublock_origin.version"
        private const val REQUEST_NOTIFICATIONS = 4102
        private const val REQUEST_AUDIO_LIBRARY = 4103
        private const val NATIVE_APP_NAME = "browser"
        private const val PREFS_NAME = "pisee_native_preferences"
        private const val PREF_ISLAND_ENABLED = "dynamic_island_enabled"
        private const val MUSIC_PAGE_FALLBACK_DELAY_MS = 12_000L
        private const val MIN_RECOVERY_INTERVAL_MS = 5_000L

        @Volatile
        private var sharedRuntime: GeckoRuntime? = null
    }
}
