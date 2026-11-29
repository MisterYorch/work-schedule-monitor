package com.workschedule.monitor.worker

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.workschedule.monitor.data.WorkScheduleApiClient
import com.workschedule.monitor.data.WidgetCache
import com.workschedule.monitor.notification.NotificationHelper
import com.workschedule.monitor.widgets.WidgetUtils
import org.json.JSONObject

class WorkScheduleSyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val isManual = inputData.getBoolean("KEY_MANUAL_REFRESH", false)
        val payload = WorkScheduleApiClient.fetchWidgetData(refresh = isManual)

        return if (payload != null) {
            val cache = WidgetCache(applicationContext)
            // Reconstruir json string básico para cache local
            val jsonObject = JSONObject().apply {
                put("status", payload.status)
                put("snapshot_id", payload.snapshotId)
                put("registration_open", payload.registrationOpen)
                put("period_complete", payload.periodComplete)
                put("collection_friday", payload.collectionFriday)
                put("marking_start", payload.markingStart)
                put("marking_end", payload.markingEnd)
                put("deadline_ect", payload.deadlineEct)
                put("deadline_utc_ms", payload.deadlineUtcMs)
                put("marked_slots", payload.markedSlots)
                put("missing_count", payload.missingCount)
                put("total_days", payload.totalDays)
                put("checked_at", payload.checkedAt)
                put("last_refresh_relative", payload.lastRefreshRelative)
                put("next_check_estimated", payload.nextCheckEstimated)
                put("cron_interval_minutes", payload.cronIntervalMinutes)
                put("worker_status", payload.workerStatus)

                val cd = JSONObject().apply {
                    put("days", payload.countdown.days)
                    put("hours", payload.countdown.hours)
                    put("minutes", payload.countdown.minutes)
                    put("seconds", payload.countdown.seconds)
                    put("formatted", payload.countdown.formatted)
                    put("is_expired", payload.countdown.isExpired)
                }
                put("countdown", cd)
            }
            cache.savePayloadJson(jsonObject.toString())

            // Lógica de Alertas Nativas de Sistema Android
            val wasOpen = cache.wasRegistrationOpen()
            val isOpen = payload.registrationOpen
            val missingCount = payload.missingCount
            val lastAlertTs = cache.getLastAlertTimestamp()
            val now = System.currentTimeMillis()

            // 1. Transición de apertura: la ventana acaba de abrir y hay turnos pendientes
            val isNewOpening = !wasOpen && isOpen && missingCount > 0

            // 2. Alerta de urgencia: faltan menos de 12 horas para el cierre y hay días sin marcar
            val hoursLeft = (payload.deadlineUtcMs - now) / (1000 * 60 * 60)
            val isUrgentDeadline = isOpen && missingCount > 0 && hoursLeft in 0..12

            // 3. Cooldown regular: 4 horas de separación entre alertas normales, 3 horas en urgencia
            val hoursSinceLastAlert = (now - lastAlertTs) / (1000 * 60 * 60)

            val shouldAlert = isNewOpening ||
                    (isUrgentDeadline && hoursSinceLastAlert >= 3) ||
                    (isOpen && missingCount > 0 && hoursSinceLastAlert >= 4)

            if (shouldAlert) {
                NotificationHelper.showShiftAlert(applicationContext, payload)
                cache.setLastAlertTimestamp(now)
            }

            cache.setWasRegistrationOpen(isOpen)
            cache.setLastMissingCount(missingCount)

            // Actualizar todos los widgets activos en la pantalla de inicio
            WidgetUtils.updateAllWidgets(applicationContext, payload)
            Result.success()
        } else {
            Result.retry()
        }
    }

    companion object {
        const val WORK_NAME_PERIODIC = "work_schedule_periodic_widget_sync"
        const val WORK_NAME_IMMEDIATE = "work_schedule_immediate_widget_sync"
    }
}
