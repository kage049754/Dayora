package com.dayflow.app.backup

import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.IOException

@CapacitorPlugin(name = "BackupFile")
class BackupFilePlugin : Plugin() {
    @PluginMethod
    fun save(call: PluginCall) {
        val filename = call.getString("filename")
        val content = call.getString("content")
        if (filename == null || !FILENAME_PATTERN.matches(filename)) {
            call.reject("Invalid backup filename.")
            return
        }
        if (content == null) {
            call.reject("Backup content is missing.")
            return
        }

        Thread {
            var createdUri: Uri? = null
            try {
                val bytes = content.toByteArray(Charsets.UTF_8)
                val savedPath: String
                val savedSize: Long
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.MediaColumns.DISPLAY_NAME, filename)
                        put(MediaStore.MediaColumns.MIME_TYPE, "application/json")
                        put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOCUMENTS + "/DayFlow")
                        put(MediaStore.MediaColumns.IS_PENDING, 1)
                    }
                    val uri = context.contentResolver.insert(MediaStore.Files.getContentUri("external"), values)
                        ?: throw IOException("Android could not create the backup document.")
                    createdUri = uri
                    context.contentResolver.openOutputStream(uri, "w")?.use { output ->
                        output.write(bytes)
                        output.flush()
                    } ?: throw IOException("Android could not open the backup document for writing.")

                    val publish = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
                    if (context.contentResolver.update(uri, publish, null, null) <= 0) {
                        throw IOException("Android could not publish the backup document.")
                    }
                    savedSize = context.contentResolver.query(
                        uri,
                        arrayOf(MediaStore.MediaColumns.SIZE),
                        null,
                        null,
                        null,
                    )?.use { cursor ->
                        if (cursor.moveToFirst()) cursor.getLong(0) else -1L
                    } ?: -1L
                    savedPath = "Documents/DayFlow/$filename"
                } else {
                    val documents = context.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS) ?: context.filesDir
                    val directory = File(documents, "DayFlow")
                    if (!directory.exists() && !directory.mkdirs()) throw IOException("Could not create the backup folder.")
                    val file = File(directory, filename)
                    file.writeBytes(bytes)
                    savedSize = file.length()
                    createdUri = Uri.fromFile(file)
                    savedPath = "App Documents/DayFlow/$filename"
                }

                if (savedSize < bytes.size) throw IOException("The saved backup file is incomplete.")
                call.resolve(JSObject().apply {
                    put("uri", createdUri.toString())
                    put("size", savedSize)
                    put("path", savedPath)
                })
            } catch (error: Exception) {
                createdUri?.let { uri -> context.contentResolver.delete(uri, null, null) }
                call.reject("Could not save the DayFlow backup file.", error)
            }
        }.start()
    }

    private companion object {
        val FILENAME_PATTERN = Regex("^dayflow-backup-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}\\.json$")
    }
}
