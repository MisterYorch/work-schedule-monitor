package com.workschedule.monitor.receiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.workschedule.monitor.worker.WorkScheduleSyncWorker

class WidgetActionReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == ACTION_REFRESH_WIDGET) {
            val originWidget = intent.getStringExtra("EXTRA_WIDGET_NAME") ?: "widget"
            Toast.makeText(context, "Sincronizando Work Schedule Monitor...", Toast.LENGTH_SHORT).show()

            val workData = Data.Builder()
                .putBoolean("KEY_MANUAL_REFRESH", true)
                .putString("KEY_ORIGIN", originWidget)
                .build()

            val syncRequest = OneTimeWorkRequestBuilder<WorkScheduleSyncWorker>()
                .setInputData(workData)
                .build()

            WorkManager.getInstance(context).enqueueUniqueWork(
                WorkScheduleSyncWorker.WORK_NAME_IMMEDIATE,
                ExistingWorkPolicy.REPLACE,
                syncRequest
            )
        }
    }

    companion object {
        const val ACTION_REFRESH_WIDGET = "com.workschedule.monitor.ACTION_REFRESH_WIDGET"
    }
}
