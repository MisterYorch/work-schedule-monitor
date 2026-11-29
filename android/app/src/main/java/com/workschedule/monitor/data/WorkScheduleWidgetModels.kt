package com.workschedule.monitor.data

data class CountdownData(
    val days: Int,
    val hours: Int,
    val minutes: Int,
    val seconds: Int,
    val formatted: String,
    val isExpired: Boolean
)

data class DayDetail(
    val date: String,
    val label: String,
    val dayName: String,
    val isMissing: Boolean
)

data class WidgetPayload(
    val status: String,
    val snapshotId: Int?,
    val registrationOpen: Boolean,
    val periodComplete: Boolean,
    val collectionFriday: String,
    val markingStart: String,
    val markingEnd: String,
    val deadlineEct: String,
    val deadlineUtcMs: Long,
    val countdown: CountdownData,
    val markedSlots: Int,
    val missingDays: List<String>,
    val missingCount: Int,
    val totalDays: Int,
    val daysDetail: List<DayDetail>,
    val checkedAt: String,
    val lastRefreshRelative: String,
    val nextCheckEstimated: String,
    val cronIntervalMinutes: Int,
    val workerStatus: String
)
