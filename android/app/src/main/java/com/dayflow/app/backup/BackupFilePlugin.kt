package com.dayflow.app.backup

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.IOException

@CapacitorPlugin(name = "BackupFile")
class BackupFilePlugin : Plugin() {
    @PluginMethod
    fun save(call: PluginCall) {
        val filename = call.getString("filename")
        val content = call.getString("content")
        if (filename == null || content == null) {
            call.reject("Backup filename or content is missing.")
            return
        }
        if (!filename.matches(Regex("^dayflow-backup-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}\\.json$"))) {
            call.reject("Invalid backup filename.")
            return
        }

        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/json"
            putExtra(Intent.EXTRA_TITLE, filename)
        }
        // Android asks the user where to save; this uses the Storage Access Framework and needs no broad storage permission.
        saveCalls[call.callbackId] = content
        startActivityForResult(call, intent, "handleSaveResult")
    }

    @ActivityCallback
    private fun handleSaveResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val content = saveCalls.remove(call.callbackId)
        if (result.resultCode != Activity.RESULT_OK) {
            call.reject("Backup export was cancelled.")
            return
        }
        val uri: Uri = result.data?.data ?: run {
            call.reject("Android did not return a save location.")
            return
        }
        if (content == null) {
            call.reject("Backup content is no longer available. Try exporting again.")
            return
        }

        try {
            val bytes = content.toByteArray(Charsets.UTF_8)
            context.contentResolver.openOutputStream(uri, "w")?.use { output ->
                output.write(bytes)
                output.flush()
            } ?: throw IOException("Android could not open the selected file for writing.")

            // Verify the actual saved contents, not only the provider's reported file size.
            val savedBytes = context.contentResolver.openInputStream(uri)?.use { input -> input.readBytes() }
                ?: throw IOException("Android could not verify the saved backup file.")
            if (!savedBytes.contentEquals(bytes)) {
                throw IOException("The saved backup file is incomplete or changed during saving.")
            }

            val storedSize = context.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)
                ?.use { cursor -> if (cursor.moveToFirst() && !cursor.isNull(0)) cursor.getLong(0) else -1L } ?: -1L
            if (storedSize >= 0 && storedSize < bytes.size) throw IOException("The saved backup file is incomplete.")
            val displayName = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else filenameFallback } ?: filenameFallback
            call.resolve(JSObject().apply {
                put("uri", uri.toString())
                put("size", if (storedSize >= 0) storedSize else bytes.size)
                put("path", displayName)
            })
        } catch (error: Exception) {
            call.reject("Could not save the DayFlow backup file to the selected location.", error)
        }
    }

    companion object {
        private const val filenameFallback = "DayFlow backup"
        private val saveCalls = java.util.concurrent.ConcurrentHashMap<String, String>()
    }
}