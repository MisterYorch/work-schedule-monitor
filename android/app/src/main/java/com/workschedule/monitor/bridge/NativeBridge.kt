package com.workschedule.monitor.bridge

import android.app.Activity
import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.webkit.JavascriptInterface
import android.widget.Toast
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import com.workschedule.monitor.notification.NotificationHelper
import com.workschedule.monitor.worker.WorkScheduleSyncWorker

/**
 * Puente JavaScript para permitir interacción directa entre el dashboard web
 * en Cloudflare y los recursos nativos del teléfono Android (Alertas, Widgets, Háptica).
 */
class NativeBridge(private val activity: Activity) {

    @JavascriptInterface
    fun isNativeApp(): Boolean {
        return true
    }

    @JavascriptInterface
    fun getAppVersion(): String {
        return "1.1.0"
    }

    @JavascriptInterface
    fun testNotification() {
        activity.runOnUiThread {
            NotificationHelper.showTestNotification(activity)
            Toast.makeText(activity, "Notificación nativa de prueba enviada", Toast.LENGTH_SHORT).show()
        }
    }

    @JavascriptInterface
    fun refreshWidgets() {
        val syncRequest = OneTimeWorkRequestBuilder<WorkScheduleSyncWorker>()
            .setInputData(workDataOf("KEY_MANUAL_REFRESH" to true))
            .build()

        WorkManager.getInstance(activity).enqueueUniqueWork(
            WorkScheduleSyncWorker.WORK_NAME_IMMEDIATE,
            ExistingWorkPolicy.REPLACE,
            syncRequest
        )
        activity.runOnUiThread {
            Toast.makeText(activity, "Sincronizando widgets de inicio...", Toast.LENGTH_SHORT).show()
        }
    }

    @JavascriptInterface
    fun triggerHaptic() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vibratorManager = activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vibratorManager?.defaultVibrator?.vibrate(
                    VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK)
                )
            } else {
                @Suppress("DEPRECATION")
                val vibrator = activity.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator?.vibrate(VibrationEffect.createOneShot(30, VibrationEffect.DEFAULT_AMPLITUDE))
                } else {
                    @Suppress("DEPRECATION")
                    vibrator?.vibrate(30)
                }
            }
        } catch (e: Exception) {
            // Ignore vibration error on unsupported hardware
        }
    }

    @JavascriptInterface
    fun checkForUpdate(interactive: Boolean) {
        activity.runOnUiThread {
            com.workschedule.monitor.updater.AppUpdateManager.checkForUpdate(activity, interactive)
        }
    }
}
