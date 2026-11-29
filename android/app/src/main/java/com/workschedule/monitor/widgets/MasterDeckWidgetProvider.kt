package com.workschedule.monitor.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import com.workschedule.monitor.R
import com.workschedule.monitor.data.WidgetCache
import com.workschedule.monitor.data.WidgetPayload

class MasterDeckWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        val cache = WidgetCache(context)
        val payload = cache.getCachedPayload()
        if (payload != null) {
            updateWidgets(context, appWidgetManager, appWidgetIds, payload)
        }
    }

    companion object {
        fun updateWidgets(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetIds: IntArray,
            payload: WidgetPayload
        ) {
            for (widgetId in appWidgetIds) {
                val views = RemoteViews(context.packageName, R.layout.widget_master_deck)

                // Barra superior
                views.setTextViewText(R.id.tv_master_last_sync, "Sync: ${payload.lastRefreshRelative}")
                if (payload.registrationOpen) {
                    views.setTextViewText(R.id.tv_master_status_badge, "ABIERTO")
                    views.setTextColor(R.id.tv_master_status_badge, ContextCompat.getColor(context, R.color.status_open))
                } else {
                    views.setTextViewText(R.id.tv_master_status_badge, "CERRADO")
                    views.setTextColor(R.id.tv_master_status_badge, ContextCompat.getColor(context, R.color.status_closed))
                }

                // Lado izquierdo: Countdown
                val cd = payload.countdown
                views.setTextViewText(R.id.tv_master_days, String.format("%02dd", cd.days))
                views.setTextViewText(R.id.tv_master_hours, String.format("%02dh", cd.hours))
                views.setTextViewText(R.id.tv_master_minutes, String.format("%02dm", cd.minutes))
                views.setTextViewText(R.id.tv_master_deadline_ect, payload.deadlineEct)

                // Lado derecho: Missing Days
                if (payload.missingCount > 0) {
                    views.setTextViewText(R.id.tv_master_missing_count, "${payload.missingCount} FALTAN")
                    views.setTextColor(R.id.tv_master_missing_count, ContextCompat.getColor(context, R.color.status_urgent))

                    val preview = payload.missingDays.take(4).joinToString(", ") + if (payload.missingDays.size > 4) "..." else ""
                    views.setTextViewText(R.id.tv_master_missing_preview, preview)
                } else {
                    views.setTextViewText(R.id.tv_master_missing_count, "COMPLETO")
                    views.setTextColor(R.id.tv_master_missing_count, ContextCompat.getColor(context, R.color.status_open))
                    views.setTextViewText(R.id.tv_master_missing_preview, "Todos los turnos cubiertos")
                }

                val periodStr = if (payload.markingStart.isNotEmpty()) {
                    "${payload.markingStart.substring(5)} al ${payload.markingEnd.substring(5)}"
                } else {
                    "Sin período activo"
                }
                views.setTextViewText(R.id.tv_master_period, periodStr)

                // Intents interactivos
                views.setOnClickPendingIntent(
                    R.id.widget_master_root,
                    WidgetUtils.createOpenAppPendingIntent(context, "master_deck_widget")
                )
                views.setOnClickPendingIntent(
                    R.id.btn_master_sync,
                    WidgetUtils.createRefreshPendingIntent(context, "master_deck_widget")
                )

                appWidgetManager.updateAppWidget(widgetId, views)
            }
        }
    }
}
