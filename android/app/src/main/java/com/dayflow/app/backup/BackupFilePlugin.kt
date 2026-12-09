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
import java.io.OutputStream
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

private data class BackupWriteSession(
    val uri: Uri,
    val output: OutputStream,
    val digest: MessageDigest,
    var bytesWritten: Long = 0L,
)

@CapacitorPlugin(name = "BackupFile")
class BackupFilePlugin : Plugin() {
    @PluginMethod
    fun start(call: PluginCall) {
        val filename = call.getString("filename")
        if (filename == null || !filename.matches(Regex("^dayflow-backup-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}\\\\.json$"))) {
            call.reject("Invalid backup filename.")
            return
        }

        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/json"
            putExtra(Intent.EXTRA_TITLE, filename)
        }
        startActivityForResult(call, intent, "handleCreateResult")
    }

    @ActivityCallback
    private fun handleCreateResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode != Activity.RESULT_OK) {
            call.reject("Backup export was cancelled.")
            return
        }
        val uri = result.data?.data
        if (uri == null) {
            call.reject("Android did not return a save location.")
            return
        }
        try {
            val output = context.contentResolver.openOutputStream(uri, "w")
                ?: throw IOException("Android could not open the selected file for writing.")
            val sessionId = UUID.randomUUID().toString()
            sessions[sessionId] = BackupWriteSession(uri, output, MessageDigest.getInstance("SHA-256"))
            val displayName = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else null } ?: "DayFlow backup"
            call.resolve(JSObject().apply {
                put("sessionId", sessionId)
                put("path", displayName)
            })
        } catch (error: Exception) {
            call.reject("Could not prepare the selected backup file.", error)
        }
    }

    @PluginMethod
    fun writeChunk(call: PluginCall) {
        val sessionId = call.getString("sessionId")
        val chunk = call.getString("chunk")
        if (sessionId == null || chunk == null) {
            call.reject("Backup transfer session or data chunk is missing.")
            return
        }
        if (chunk.length > MAX_CHUNK_CHARACTERS) {
            call.reject("Backup data chunk is too large.")
            return
        }
        val session = sessions[sessionId]
        if (session == null) {
            call.reject("Backup transfer session expired. Start the backup again.")
            return
        }
        try {
            val bytes = chunk.toByteArray(Charsets.UTF_8)
            synchronized(session) {
                session.output.write(bytes)
                session.digest.update(bytes)
                session.bytesWritten += bytes.size
                session.output.flush()
            }
            call.resolve()
        } catch (error: Exception) {
            sessions.remove(sessionId)
            runCatching { session.output.close() }
            call.reject("Could not write a backup data chunk.", error)
        }
    }

    @PluginMethod
    fun finish(call: PluginCall) {
        val sessionId = call.getString("sessionId")
        if (sessionId == null) {
            call.reject("Backup transfer session is missing.")
            return
        }
        val session = sessions.remove(sessionId)
        if (session == null) {
            call.reject("Backup transfer session expired. Start the backup again.")
            return
        }
        try {
            val expectedDigest: ByteArray
            val bytesWritten: Long
            synchronized(session) {
                session.output.flush()
                session.output.close()
                expectedDigest = session.digest.digest()
                bytesWritten = session.bytesWritten
            }

            val verifyDigest = MessageDigest.getInstance("SHA-256")
            var verifiedBytes = 0L
            context.contentResolver.openInputStream(session.uri)?.use { input ->
                val buffer = ByteArray(32 * 1024)
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    verifyDigest.update(buffer, 0, count)
                    verifiedBytes += count
                }
            } ?: throw IOException("Android could not reopen the saved backup for verification.")

            if (verifiedBytes != bytesWritten || !expectedDigest.contentEquals(verifyDigest.digest())) {
                throw IOException("The saved backup is incomplete or changed during writing.")
            }

            val storedSize = context.contentResolver.query(session.uri, arrayOf(OpenableColumns.SIZE), null, null, null)
                ?.use { cursor -> if (cursor.moveToFirst() && !cursor.isNull(0)) cursor.getLong(0) else -1L } ?: -1L
            if (storedSize >= 0 && storedSize != bytesWritten) {
                throw IOException("The saved backup file size does not match the exported data.")
            }

            call.resolve(JSObject().apply {
                put("uri", session.uri.toString())
                put("size", bytesWritten)
                put("sha256", expectedDigest.joinToString("") { "%02x".format(it) })
            })
        } catch (error: Exception) {
            runCatching { session.output.close() }
            call.reject("Could not finish or verify the DayFlow backup file.", error)
        }
    }

    @PluginMethod
    fun cancel(call: PluginCall) {
        val sessionId = call.getString("sessionId")
        if (sessionId != null) {
            sessions.remove(sessionId)?.let { session ->
                runCatching { session.output.close() }
            }
        }
        call.resolve()
    }

    companion object {
        private const val MAX_CHUNK_CHARACTERS = 48 * 1024
        private val sessions = ConcurrentHashMap<String, BackupWriteSession>()
    }
}
