package com.workschedule.monitor.data

import android.content.Context
import android.content.SharedPreferences

class WidgetCache(context: Context) {
    private val prefs: SharedPreferences = context.getSharedPreferences("work_schedule_widget_prefs", Context.MODE_PRIVATE)

    fun savePayloadJson(json: String) {
        prefs.edit().putString(KEY_PAYLOAD, json).apply()
    }

    fun getCachedPayload(): WidgetPayload? {
        val json = prefs.getString(KEY_PAYLOAD, null) ?: return null
        return try {
            WorkScheduleApiClient.parsePayload(json)
        } catch (e: Exception) {
            null
        }
    }

    fun getLastAlertTimestamp(): Long = prefs.getLong(KEY_LAST_ALERT_TS, 0L)
    fun setLastAlertTimestamp(timestamp: Long) {
        prefs.edit().putLong(KEY_LAST_ALERT_TS, timestamp).apply()
    }

    fun wasRegistrationOpen(): Boolean = prefs.getBoolean(KEY_WAS_REG_OPEN, false)
    fun setWasRegistrationOpen(isOpen: Boolean) {
        prefs.edit().putBoolean(KEY_WAS_REG_OPEN, isOpen).apply()
    }

    fun getLastMissingCount(): Int = prefs.getInt(KEY_LAST_MISSING_COUNT, -1)
    fun setLastMissingCount(count: Int) {
        prefs.edit().putInt(KEY_LAST_MISSING_COUNT, count).apply()
    }

    companion object {
        private const val KEY_PAYLOAD = "cached_widget_payload"
        private const val KEY_LAST_ALERT_TS = "key_last_alert_ts"
        private const val KEY_WAS_REG_OPEN = "key_was_reg_open"
        private const val KEY_LAST_MISSING_COUNT = "key_last_missing_count"
    }
}
