package com.workschedule.monitor.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import com.workschedule.monitor.MainActivity
import com.workschedule.monitor.data.WidgetPayload
import com.workschedule.monitor.receiver.WidgetActionReceiver

object WidgetUtils {

    fun createOpenAppPendingIntent(context: Context, widgetName: String): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("EXTRA_ORIGIN_WIDGET", widgetName)
        }
        return PendingIntent.getActivity(
            context,
            widgetName.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun createRefreshPendingIntent(context: Context, widgetName: String): PendingIntent {
        val intent = Intent(context, WidgetActionReceiver::class.java).apply {
            action = WidgetActionReceiver.ACTION_REFRESH_WIDGET
            putExtra("EXTRA_WIDGET_NAME", widgetName)
        }
        return PendingIntent.getBroadcast(
            context,
            widgetName.hashCode() + 100,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun updateAllWidgets(context: Context, payload: WidgetPayload) {
        val appWidgetManager = AppWidgetManager.getInstance(context)

        // 1. Countdown Widget
        val countdownIds = appWidgetManager.getAppWidgetIds(
            ComponentName(context, CountdownWidgetProvider::class.java)
        )
        if (countdownIds.isNotEmpty()) {
            CountdownWidgetProvider.updateWidgets(context, appWidgetManager, countdownIds, payload)
        }

        // 2. Missing Days Widget
        val missingDaysIds = appWidgetManager.getAppWidgetIds(
            ComponentName(context, MissingDaysWidgetProvider::class.java)
        )
        if (missingDaysIds.isNotEmpty()) {
            MissingDaysWidgetProvider.updateWidgets(context, appWidgetManager, missingDaysIds, payload)
        }

        // 3. Telemetry Widget
        val telemetryIds = appWidgetManager.getAppWidgetIds(
            ComponentName(context, TelemetryWidgetProvider::class.java)
        )
        if (telemetryIds.isNotEmpty()) {
            TelemetryWidgetProvider.updateWidgets(context, appWidgetManager, telemetryIds, payload)
        }

        // 4. Master Chrono Deck Widget
        val masterDeckIds = appWidgetManager.getAppWidgetIds(
            ComponentName(context, MasterDeckWidgetProvider::class.java)
        )
        if (masterDeckIds.isNotEmpty()) {
            MasterDeckWidgetProvider.updateWidgets(context, appWidgetManager, masterDeckIds, payload)
        }
    }
}
