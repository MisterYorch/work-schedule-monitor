package com.workschedule.monitor.updater

import android.app.Activity
import android.app.ProgressDialog
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.core.content.FileProvider
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

object AppUpdateManager {

    private const val UPDATE_ENDPOINT = "https://YOUR_WORKER.workers.dev/api/app-update"

    data class UpdateInfo(
        val versionCode: Int,
        val versionName: String,
        val apkUrl: String,
        val changelog: List<String>
    )

    fun checkForUpdate(activity: Activity, interactive: Boolean = false) {
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val url = URL(UPDATE_ENDPOINT)
                val connection = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 8000
                    readTimeout = 8000
                    requestMethod = "GET"
                }

                if (connection.responseCode == 200) {
                    val response = connection.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(response)

                    val remoteCode = json.optInt("version_code", 0)
                    val remoteName = json.optString("version_name", "")
                    val apkUrl = json.optString("apk_url", "")

                    val changelogArr = json.optJSONArray("changelog")
                    val changelogList = mutableListOf<String>()
                    if (changelogArr != null) {
                        for (i in 0 until changelogArr.length()) {
                            changelogList.add(changelogArr.getString(i))
                        }
                    }

                    val pInfo = activity.packageManager.getPackageInfo(activity.packageName, 0)
                    val localCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        pInfo.longVersionCode.toInt()
                    } else {
                        @Suppress("DEPRECATION")
                        pInfo.versionCode
                    }

                    withContext(Dispatchers.Main) {
                        if (remoteCode > localCode && apkUrl.isNotEmpty()) {
                            showUpdatePrompt(activity, UpdateInfo(remoteCode, remoteName, apkUrl, changelogList))
                        } else if (interactive) {
                            Toast.makeText(
                                activity,
                                "Tu app está actualizada a la última versión (v${pInfo.versionName})",
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                    }
                } else if (interactive) {
                    withContext(Dispatchers.Main) {
                        Toast.makeText(activity, "No se pudo verificar actualizaciones (Error ${connection.responseCode})", Toast.LENGTH_SHORT).show()
                    }
                }
            } catch (e: Exception) {
                if (interactive) {
                    withContext(Dispatchers.Main) {
                        Toast.makeText(activity, "Error al buscar actualizaciones: ${e.localizedMessage}", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
    }

    private fun showUpdatePrompt(activity: Activity, info: UpdateInfo) {
        val message = StringBuilder().apply {
            append("Se ha encontrado una nueva versión de Work Schedule Monitor.\n\n")
            if (info.changelog.isNotEmpty()) {
                append("Novedades:\n")
                info.changelog.forEach {
                    append("• $it\n")
                }
                append("\n")
            }
            append("Se actualizará directamente sin perder tus datos ni tus widgets.")
        }.toString()

        AlertDialog.Builder(activity)
            .setTitle("Actualización Disponible (v${info.versionName})")
            .setMessage(message)
            .setPositiveButton("Actualizar Ahora") { _, _ ->
                checkInstallPermissionAndDownload(activity, info.apkUrl, info.versionName)
            }
            .setNegativeButton("Más tarde", null)
            .show()
    }

    private fun checkInstallPermissionAndDownload(activity: Activity, apkUrl: String, versionName: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (!activity.packageManager.canRequestPackageInstalls()) {
                AlertDialog.Builder(activity)
                    .setTitle("Permiso de Actualización Requerido")
                    .setMessage("Para actualizar la app directamente desde el teléfono, concede permiso para instalar desde esta fuente.")
                    .setPositiveButton("Configuración") { _, _ ->
                        val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                            data = Uri.parse("package:${activity.packageName}")
                        }
                        activity.startActivity(intent)
                    }
                    .setNegativeButton("Cancelar", null)
                    .show()
                return
            }
        }

        downloadAndInstallApk(activity, apkUrl, versionName)
    }

    @Suppress("DEPRECATION")
    private fun downloadAndInstallApk(activity: Activity, apkUrl: String, versionName: String) {
        val progressDialog = ProgressDialog(activity).apply {
            setTitle("Descargando Work Schedule Monitor v$versionName")
            setMessage("Descargando actualización en tu teléfono...")
            setProgressStyle(ProgressDialog.STYLE_HORIZONTAL)
            isIndeterminate = false
            max = 100
            progress = 0
            setCancelable(false)
            show()
        }

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val url = URL(apkUrl)
                val connection = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15000
                    readTimeout = 30000
                    instanceFollowRedirects = true
                    connect()
                }

                val fileLength = connection.contentLength
                val downloadsDir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: activity.cacheDir
                val apkFile = File(downloadsDir, "WorkScheduleMonitor-v$versionName.apk")

                connection.inputStream.use { input ->
                    FileOutputStream(apkFile).use { output ->
                        val buffer = ByteArray(8 * 1024)
                        var total: Long = 0
                        var count: Int

                        while (input.read(buffer).also { count = it } != -1) {
                            total += count
                            if (fileLength > 0) {
                                val progress = ((total * 100) / fileLength).toInt()
                                withContext(Dispatchers.Main) {
                                    progressDialog.progress = progress
                                }
                            }
                            output.write(buffer, 0, count)
                        }
                        output.flush()
                    }
                }

                withContext(Dispatchers.Main) {
                    progressDialog.dismiss()
                    launchPackageInstaller(activity, apkFile)
                }

            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    progressDialog.dismiss()
                    Toast.makeText(activity, "Error al descargar actualización: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    fun launchPackageInstaller(context: Context, apkFile: File) {
        try {
            val apkUri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                apkFile
            )

            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(apkUri, "application/vnd.android.package-archive")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION
            }

            context.startActivity(intent)
        } catch (e: Exception) {
            Toast.makeText(context, "Error al iniciar instalador: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }
}
