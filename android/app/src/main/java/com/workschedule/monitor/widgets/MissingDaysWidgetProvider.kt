package com.workschedule.monitor.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import com.workschedule.monitor.R
import com.workschedule.monitor.data.WidgetCache
import com.workschedule.monitor.data.WidgetPayload

class MissingDaysWidgetProvider : AppWidgetProvider() {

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
                val views = RemoteViews(context.packageName, R.layout.widget_missing_days)

                // Rango de fechas
                val rangeText = if (payload.markingStart.isNotEmpty() && payload.markingEnd.isNotEmpty()) {
                    "${payload.markingStart} - ${payload.markingEnd}"
                } else {
                    "Sin período activo"
                }
                views.setTextViewText(R.id.tv_period_range, rangeText)

                // Slots marcados
                views.setTextViewText(R.id.tv_slots_count, "${payload.markedSlots} Slots Marcados")

                // Badge y lista de días faltantes
                if (payload.missingCount > 0) {
                    views.setTextViewText(R.id.tv_missing_badge, "${payload.missingCount} FALTANTES")
                    views.setTextColor(R.id.tv_missing_badge, ContextCompat.getColor(context, R.color.status_urgent))

                    val formattedDays = payload.missingDays.joinToString("  •  ")
                    views.setTextViewText(R.id.tv_missing_days_list, formattedDays)
                    views.setTextColor(R.id.tv_missing_days_list, ContextCompat.getColor(context, R.color.status_urgent))
                } else {
                    views.setTextViewText(R.id.tv_missing_badge, "TODO CUBIERTO")
                    views.setTextColor(R.id.tv_missing_badge, ContextCompat.getColor(context, R.color.status_open))

                    views.setTextViewText(R.id.tv_missing_days_list, "¡Excelente! Todos los turnos del período están cubiertos.")
                    views.setTextColor(R.id.tv_missing_days_list, ContextCompat.getColor(context, R.color.status_open))
                }

                // Intents interactivos
                views.setOnClickPendingIntent(
                    R.id.widget_missing_root,
                    WidgetUtils.createOpenAppPendingIntent(context, "missing_days_widget")
                )
                views.setOnClickPendingIntent(
                    R.id.btn_missing_refresh,
                    WidgetUtils.createRefreshPendingIntent(context, "missing_days_widget")
                )

                appWidgetManager.updateAppWidget(widgetId, views)
            }
        }
    }
}
