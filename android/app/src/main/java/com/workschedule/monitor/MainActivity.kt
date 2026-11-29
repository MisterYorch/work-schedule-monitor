package com.workschedule.monitor

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.ProgressBar
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.workschedule.monitor.bridge.NativeBridge
import com.workschedule.monitor.notification.NotificationHelper
import com.workschedule.monitor.worker.WorkScheduleSyncWorker
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private val dashboardUrl = "https://YOUR_WORKER.workers.dev"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        // Inicializar canal de notificaciones nativas de alta prioridad
        NotificationHelper.createNotificationChannel(this)

        // Solicitar permisos de notificación en Android 13+ (API 33+)
        checkAndRequestNotificationPermission()

        webView = findViewById(R.id.webview_dashboard)
        progressBar = findViewById(R.id.progress_loading)

        val btnWidgets = findViewById<Button>(R.id.btn_open_widget_guide)
        btnWidgets.setOnClickListener {
            showWidgetGuideDialog()
        }

        val btnCheckUpdate = findViewById<Button>(R.id.btn_check_update)
        btnCheckUpdate.setOnClickListener {
            com.workschedule.monitor.updater.AppUpdateManager.checkForUpdate(this, interactive = true)
        }

        setupWebView()
        setupPeriodicWidgetSync()
        startLiveAlertStream()

        // Búsqueda silenciosa de actualizaciones en segundo plano al inicio
        com.workschedule.monitor.updater.AppUpdateManager.checkForUpdate(this, interactive = false)
    }

    /**
     * Escucha en tiempo real (SSE) los eventos y alertas disparadas desde la PC o la Web
     * para hacer sonar la notificación nativa de inmediato en este teléfono.
     */
    private fun startLiveAlertStream() {
        lifecycleScope.launch(Dispatchers.IO) {
            while (isActive) {
                var conn: HttpURLConnection? = null
                try {
                    val topic = "work-schedule-monitor"
                    val url = URL("https://ntfy.sh/$topic/sse")
                    conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        setRequestProperty("Accept", "text/event-stream")
                        connectTimeout = 15000
                        readTimeout = 0
                    }

                    if (conn.responseCode == 200) {
                        val reader = conn.inputStream.bufferedReader()
                        var line: String?
                        while (isActive && reader.readLine().also { line = it } != null) {
                            val l = line ?: continue
                            if (l.startsWith("data:")) {
                                val jsonStr = l.removePrefix("data:").trim()
                                try {
                                    val obj = JSONObject(jsonStr)
                                    val event = obj.optString("event")
                                    if (event == "message") {
                                        val title = obj.optString("title", "Work Schedule Monitor · Alerta Unificada")
                                        val message = obj.optString("message", "Notificación recibida en todos tus dispositivos.")
                                        withContext(Dispatchers.Main) {
                                            NotificationHelper.showTestNotification(this@MainActivity, title, message)
                                            Toast.makeText(this@MainActivity, title, Toast.LENGTH_SHORT).show()
                                        }
                                    }
                                } catch (e: Exception) {}
                            }
                        }
                    }
                } catch (e: Exception) {
                    delay(10000)
                } finally {
                    conn?.disconnect()
                }
            }
        }
    }

    private fun checkAndRequestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val permission = Manifest.permission.POST_NOTIFICATIONS
            if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, arrayOf(permission), REQUEST_POST_NOTIFICATIONS)
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT

        // Inyectar puente nativo para comunicación bidireccional JS <-> Android
        webView.addJavascriptInterface(NativeBridge(this), "WorkScheduleNative")

        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                progressBar.visibility = View.GONE
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (newProgress < 100) {
                    progressBar.visibility = View.VISIBLE
                } else {
                    progressBar.visibility = View.GONE
                }
            }
        }

        webView.loadUrl(dashboardUrl)
    }

    private fun setupPeriodicWidgetSync() {
        val periodicSyncRequest = PeriodicWorkRequestBuilder<WorkScheduleSyncWorker>(
            15, TimeUnit.MINUTES,
            5, TimeUnit.MINUTES
        ).build()

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            WorkScheduleSyncWorker.WORK_NAME_PERIODIC,
            ExistingPeriodicWorkPolicy.KEEP,
            periodicSyncRequest
        )
    }

    private fun showWidgetGuideDialog() {
        AlertDialog.Builder(this)
            .setTitle("Widgets de Work Schedule Monitor")
            .setMessage(
                "¡Puedes añadir widgets a la pantalla de inicio de tu Android!\n\n" +
                "1. Mantén presionada un área vacía de tu pantalla de inicio.\n" +
                "2. Toca 'Widgets' en el menú emergente.\n" +
                "3. Busca 'Work Schedule Monitor' en la lista.\n" +
                "4. Podrás escoger entre:\n" +
                "   • Cuenta Atrás (Cuenta regresiva hacia la ventana de availability)\n" +
                "   • Días Faltantes (Lista y estado de turnos por marcar)\n" +
                "   • Tiempos de Refresco (Última sincronización y botón manual)\n" +
                "   • Master Chrono Deck (Cockpit completo todo en uno)\n\n" +
                "Los widgets se actualizan automáticamente en segundo plano cada 15-30 minutos y disponen de sincronización instantánea al pulsar el icono de refresco."
            )
            .setPositiveButton("Entendido", null)
            .show()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    companion object {
        private const val REQUEST_POST_NOTIFICATIONS = 1001
    }
}
