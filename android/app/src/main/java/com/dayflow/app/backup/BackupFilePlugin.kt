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
import java.io.BufferedReader
import java.io.BufferedWriter
import java.io.FilterInputStream
import java.io.FilterOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.InputStreamReader
import java.io.OutputStream
import java.io.OutputStreamWriter

private class CountingOutputStream(output: OutputStream) : FilterOutputStream(output) {
    var byteCount = 0L
        private set

    override fun write(value: Int) {
        out.write(value)
        byteCount += 1
    }

    override fun write(buffer: ByteArray, offset: Int, length: Int) {
        out.write(buffer, offset, length)
        byteCount += length
    }
}

private class CountingInputStream(input: InputStream) : FilterInputStream(input) {
    var byteCount = 0L
        private set

    override fun read(): Int {
        val value = `in`.read()
        if (value >= 0) byteCount += 1
        return value
    }

    override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
        val count = `in`.read(buffer, offset, length)
        if (count > 0) byteCount += count
        return count
    }
}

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
            // Stream UTF-8 text to disk. Do not create a second full-size byte array for large photo backups.
            val rawOutput = context.contentResolver.openOutputStream(uri, "w")
                ?: throw IOException("Android could not open the selected file for writing.")
            val countedOutput = CountingOutputStream(rawOutput)
            BufferedWriter(OutputStreamWriter(countedOutput, Charsets.UTF_8)).use { writer ->
                writer.write(content)
            }
            val bytesWritten = countedOutput.byteCount

            // Verify in small buffers so large backups do not require another full-size in-memory copy.
            val rawInput = context.contentResolver.openInputStream(uri)
                ?: throw IOException("Android could not verify the saved backup file.")
            val countedInput = CountingInputStream(rawInput)
            var verifiedCharacters = 0
            BufferedReader(InputStreamReader(countedInput, Charsets.UTF_8)).use { reader ->
                val buffer = CharArray(8192)
                while (true) {
                    val count = reader.read(buffer)
                    if (count < 0) break
                    val chunk = String(buffer, 0, count)
                    if (!content.regionMatches(verifiedCharacters, chunk, 0, count)) {
                        throw IOException("The saved backup file is incomplete or changed during saving.")
                    }
                    verifiedCharacters += count
                }
            }
            if (verifiedCharacters != content.length || countedInput.byteCount != bytesWritten) {
                throw IOException("The saved backup file is incomplete or changed during saving.")
            }

            val storedSize = context.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)
                ?.use { cursor -> if (cursor.moveToFirst() && !cursor.isNull(0)) cursor.getLong(0) else -1L } ?: -1L
            if (storedSize >= 0 && storedSize != bytesWritten) {
                throw IOException("The saved backup file size does not match the exported data.")
            }
            val displayName = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else filenameFallback } ?: filenameFallback
            call.resolve(JSObject().apply {
                put("uri", uri.toString())
                put("size", bytesWritten)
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
