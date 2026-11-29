package com.workschedule.monitor.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import com.workschedule.monitor.R
import com.workschedule.monitor.data.WidgetCache
import com.workschedule.monitor.data.WidgetPayload

class CountdownWidgetProvider : AppWidgetProvider() {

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
                val views = RemoteViews(context.packageName, R.layout.widget_countdown)

                // Pods de cuenta regresiva
                val cd = payload.countdown
                val daysStr = String.format("%02d", cd.days)
                val hoursStr = String.format("%02d", cd.hours)
                val minsStr = String.format("%02d", cd.minutes)

                views.setTextViewText(R.id.tv_countdown_days, daysStr)
                views.setTextViewText(R.id.tv_countdown_hours, hoursStr)
                views.setTextViewText(R.id.tv_countdown_minutes, minsStr)

                // Badge de Registro Abierto / Cerrado
                if (payload.registrationOpen) {
                    views.setTextViewText(R.id.tv_status_badge, "ABIERTO")
                    views.setTextColor(R.id.tv_status_badge, ContextCompat.getColor(context, R.color.status_open))
                } else {
                    views.setTextViewText(R.id.tv_status_badge, "CERRADO")
                    views.setTextColor(R.id.tv_status_badge, ContextCompat.getColor(context, R.color.status_closed))
                }

                // Deadline
                val deadlineText = if (payload.deadlineEct.isNotEmpty()) {
                    "Cierre: ${payload.deadlineEct}"
                } else {
                    "Sin período activo"
                }
                views.setTextViewText(R.id.tv_deadline_label, deadlineText)

                // Intents interactivos
                views.setOnClickPendingIntent(
                    R.id.widget_root,
                    WidgetUtils.createOpenAppPendingIntent(context, "countdown_widget")
                )
                views.setOnClickPendingIntent(
                    R.id.btn_widget_refresh,
                    WidgetUtils.createRefreshPendingIntent(context, "countdown_widget")
                )

                appWidgetManager.updateAppWidget(widgetId, views)
            }
        }
    }
}
