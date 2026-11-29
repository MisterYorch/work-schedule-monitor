package com.workschedule.monitor.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

object WorkScheduleApiClient {
    private const val BASE_URL = "https://YOUR_WORKER.workers.dev"

    suspend fun fetchWidgetData(refresh: Boolean = false): WidgetPayload? = withContext(Dispatchers.IO) {
        val endpoint = if (refresh) "$BASE_URL/api/widget?refresh=1" else "$BASE_URL/api/widget"
        var conn: HttpURLConnection? = null
        try {
            val url = URL(endpoint)
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10000
                readTimeout = 15000
                setRequestProperty("Accept", "application/json")
                setRequestProperty("User-Agent", "WorkScheduleMonitor-AndroidWidget/1.0")
            }

            if (conn.responseCode != HttpURLConnection.HTTP_OK) {
                return@withContext null
            }

            val reader = BufferedReader(InputStreamReader(conn.inputStream))
            val sb = StringBuilder()
            var line: String?
            while (reader.readLine().also { line = it } != null) {
                sb.append(line)
            }
            reader.close()

            parsePayload(sb.toString())
        } catch (e: Exception) {
            e.printStackTrace()
            null
        } finally {
            conn?.disconnect()
        }
    }

    fun parsePayload(jsonString: String): WidgetPayload {
        val root = JSONObject(jsonString)

        val cdObj = root.optJSONObject("countdown") ?: JSONObject()
        val countdown = CountdownData(
            days = cdObj.optInt("days", 0),
            hours = cdObj.optInt("hours", 0),
            minutes = cdObj.optInt("minutes", 0),
            seconds = cdObj.optInt("seconds", 0),
            formatted = cdObj.optString("formatted", "0d 00h 00m"),
            isExpired = cdObj.optBoolean("is_expired", false)
        )

        val missingDaysList = mutableListOf<String>()
        val missingArr = root.optJSONArray("missing_days") ?: JSONArray()
        for (i in 0 until missingArr.length()) {
            missingDaysList.add(missingArr.getString(i))
        }

        val daysDetailList = mutableListOf<DayDetail>()
        val daysDetailArr = root.optJSONArray("days_detail") ?: JSONArray()
        for (i in 0 until daysDetailArr.length()) {
            val d = daysDetailArr.getJSONObject(i)
            daysDetailList.add(
                DayDetail(
                    date = d.optString("date", ""),
                    label = d.optString("label", ""),
                    dayName = d.optString("dayName", ""),
                    isMissing = d.optBoolean("isMissing", false)
                )
            )
        }

        return WidgetPayload(
            status = root.optString("status", "ok"),
            snapshotId = if (root.has("snapshot_id") && !root.isNull("snapshot_id")) root.optInt("snapshot_id") else null,
            registrationOpen = root.optBoolean("registration_open", false),
            periodComplete = root.optBoolean("period_complete", false),
            collectionFriday = root.optString("collection_friday", ""),
            markingStart = root.optString("marking_start", ""),
            markingEnd = root.optString("marking_end", ""),
            deadlineEct = root.optString("deadline_ect", ""),
            deadlineUtcMs = root.optLong("deadline_utc_ms", 0L),
            countdown = countdown,
            markedSlots = root.optInt("marked_slots", 0),
            missingDays = missingDaysList,
            missingCount = root.optInt("missing_count", missingDaysList.size),
            totalDays = root.optInt("total_days", daysDetailList.size),
            daysDetail = daysDetailList,
            checkedAt = root.optString("checked_at", ""),
            lastRefreshRelative = root.optString("last_refresh_relative", "Hace un momento"),
            nextCheckEstimated = root.optString("next_check_estimated", ""),
            cronIntervalMinutes = root.optInt("cron_interval_minutes", 30),
            workerStatus = root.optString("worker_status", "ONLINE")
        )
    }
}
