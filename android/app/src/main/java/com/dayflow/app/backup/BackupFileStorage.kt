package com.dayflow.app.backup

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import java.io.File
import java.io.IOException

internal data class SavedBackupFile(
    val uri: Uri,
    val size: Long,
    val path: String,
)

/** Shared Documents export on Android 10+, app-private fallback on Android 9 and earlier. */
internal object BackupFileStorage {
    private val filenamePattern = Regex("^dayflow-backup-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}\\.json$")

    fun save(context: Context, filename: String, content: String): SavedBackupFile {
        require(filenamePattern.matches(filename)) { "Invalid backup filename." }
        val bytes = content.toByteArray(Charsets.UTF_8)
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            saveSharedDocument(context, filename, bytes)
        } else {
            saveAppSpecificDocument(context, filename, bytes)
        }
    }

    private fun saveSharedDocument(context: Context, filename: String, bytes: ByteArray): SavedBackupFile {
        val resolver = context.contentResolver
        var uri: Uri? = null
        try {
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, filename)
                put(MediaStore.MediaColumns.MIME_TYPE, "application/json")
                put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOCUMENTS + "/DayFlow")
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val created = resolver.insert(MediaStore.Files.getContentUri("external"), values)
                ?: throw IOException("Android could not create the backup document.")
            uri = created
            resolver.openOutputStream(created, "w")?.use { output ->
                output.write(bytes)
                output.flush()
            } ?: throw IOException("Android could not open the backup document for writing.")

            val publish = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
            if (resolver.update(created, publish, null, null) <= 0) {
                throw IOException("Android could not publish the backup document.")
            }
            val storedSize = resolver.query(
                created,
                arrayOf(MediaStore.MediaColumns.SIZE),
                null,
                null,
                null,
            )?.use { cursor -> if (cursor.moveToFirst()) cursor.getLong(0) else -1L } ?: -1L
            if (storedSize < bytes.size) throw IOException("The saved backup file is incomplete.")
            return SavedBackupFile(created, storedSize, "Documents/DayFlow/$filename")
        } catch (error: Exception) {
            uri?.let { created -> runCatching { resolver.delete(created, null, null) } }
            throw error
        }
    }

    private fun saveAppSpecificDocument(context: Context, filename: String, bytes: ByteArray): SavedBackupFile {
        val documents = context.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS) ?: context.filesDir
        val directory = File(documents, "DayFlow")
        if (!directory.exists() && !directory.mkdirs()) throw IOException("Could not create the backup folder.")
        val file = File(directory, filename)
        try {
            file.writeBytes(bytes)
            val storedSize = file.length()
            if (storedSize < bytes.size) throw IOException("The saved backup file is incomplete.")
            return SavedBackupFile(Uri.fromFile(file), storedSize, "App Documents/DayFlow/$filename")
        } catch (error: Exception) {
            file.delete()
            throw error
        }
    }
}
