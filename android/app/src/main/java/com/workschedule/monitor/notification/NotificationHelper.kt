package com.workschedule.monitor.notification

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.workschedule.monitor.MainActivity
import com.workschedule.monitor.R
import com.workschedule.monitor.data.WidgetPayload
import com.workschedule.monitor.receiver.WidgetActionReceiver

object NotificationHelper {

    const val CHANNEL_ID = "work_schedule_shifts_channel"
    const val CHANNEL_NAME = "Turnos y Disponibilidad Work Schedule"
    const val CHANNEL_DESC = "Alertas nativas de apertura de período de turnos y días pendientes"
    const val NOTIFICATION_ID_SHIFT = 1001
    const val NOTIFICATION_ID_TEST = 1002

    fun createNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val importance = NotificationManager.IMPORTANCE_HIGH
            val channel = NotificationChannel(CHANNEL_ID, CHANNEL_NAME, importance).apply {
                description = CHANNEL_DESC
                enableLights(true)
                lightColor = Color.parseColor("#84CC16") // Verde Limón
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 200, 100, 200)
                setShowBadge(true)
            }
            val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            notificationManager.createNotificationChannel(channel)
        }
    }

    /**
     * Muestra alerta nativa de turno cuando el período está abierto y faltan días por marcar
     */
    fun showShiftAlert(context: Context, payload: WidgetPayload) {
        createNotificationChannel(context)

        val openAppIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val openAppPendingIntent = PendingIntent.getActivity(
            context,
            0,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
        )

        val syncIntent = Intent(context, WidgetActionReceiver::class.java).apply {
            action = WidgetActionReceiver.ACTION_REFRESH_WIDGET
        }
        val syncPendingIntent = PendingIntent.getBroadcast(
            context,
            1,
            syncIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
        )

        val title = "Ventana Abierta · Cierre en ${payload.countdown.formatted}"
        val summary = "${payload.missingCount} días pendientes por marcar (${payload.markingStart} al ${payload.markingEnd})"

        val bigText = StringBuilder().apply {
            append("Período: ${payload.markingStart} al ${payload.markingEnd}\n")
            append("Límite en Ecuador: ${payload.deadlineEct}\n")
            append("Tiempo restante: ${payload.countdown.formatted}\n")
            append("${payload.missingCount} días sin marcar de ${payload.totalDays} totales")
        }.toString()

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_timer)
            .setContentTitle(title)
            .setContentText(summary)
            .setStyle(NotificationCompat.BigTextStyle().bigText(bigText))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setColor(Color.parseColor("#84CC16"))
            .setAutoCancel(true)
            .setContentIntent(openAppPendingIntent)
            .addAction(R.drawable.ic_refresh, "Sincronizar", syncPendingIntent)
            .addAction(R.drawable.ic_calendar, "Abrir Consola", openAppPendingIntent)
            .build()

        try {
            NotificationManagerCompat.from(context).notify(NOTIFICATION_ID_SHIFT, notification)
        } catch (e: SecurityException) {
            // Permiso no concedido en Android 13+
        }
    }

    /**
     * Muestra notificación nativa de prueba para verificar sonido, vibración y estilo
     */
    fun showTestNotification(context: Context, customTitle: String? = null, customMessage: String? = null) {
        createNotificationChannel(context)

        val openAppIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val openAppPendingIntent = PendingIntent.getActivity(
            context,
            0,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
        )

        val defaultBigText = "Sistema nativo de notificaciones activo.\n" +
                "Recibirás avisos prioritarios cuando el registro de turnos abra y recordatorios periódicos antes del cierre en hora Ecuador (UTC-5)."

        val title = customTitle ?: "Work Schedule Monitor · Alerta Nativa Activa"
        val message = customMessage ?: "Notificaciones del sistema Android configuradas con éxito."
        val bigText = customMessage ?: defaultBigText

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_timer)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(bigText))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setColor(Color.parseColor("#84CC16"))
            .setAutoCancel(true)
            .setContentIntent(openAppPendingIntent)
            .addAction(R.drawable.ic_calendar, "Abrir Monitor", openAppPendingIntent)
            .build()

        try {
            NotificationManagerCompat.from(context).notify(NOTIFICATION_ID_TEST, notification)
        } catch (e: SecurityException) {
            // Permiso no concedido
        }
    }
}
