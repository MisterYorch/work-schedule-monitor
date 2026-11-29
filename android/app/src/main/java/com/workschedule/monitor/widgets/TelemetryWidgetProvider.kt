package com.workschedule.monitor.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import com.workschedule.monitor.R
import com.workschedule.monitor.data.WidgetCache
import com.workschedule.monitor.data.WidgetPayload

class TelemetryWidgetProvider : AppWidgetProvider() {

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
                val views = RemoteViews(context.packageName, R.layout.widget_telemetry)

                views.setTextViewText(R.id.tv_worker_status, payload.workerStatus)
                views.setTextViewText(R.id.tv_last_refresh, payload.lastRefreshRelative)

                val nextText = if (payload.nextCheckEstimated.isNotEmpty()) {
                    "En ~${payload.cronIntervalMinutes} min (Cron)"
                } else {
                    "Cron cada 30m"
                }
                views.setTextViewText(R.id.tv_next_refresh, nextText)

                val snapText = if (payload.snapshotId != null) {
                    "Snapshot #${payload.snapshotId} (D1)"
                } else {
                    "Sin snapshots"
                }
                views.setTextViewText(R.id.tv_snapshot_id, snapText)

                // Intents interactivos
                views.setOnClickPendingIntent(
                    R.id.widget_telemetry_root,
                    WidgetUtils.createOpenAppPendingIntent(context, "telemetry_widget")
                )
                views.setOnClickPendingIntent(
                    R.id.btn_telemetry_sync,
                    WidgetUtils.createRefreshPendingIntent(context, "telemetry_widget")
                )

                appWidgetManager.updateAppWidget(widgetId, views)
            }
        }
    }
}
