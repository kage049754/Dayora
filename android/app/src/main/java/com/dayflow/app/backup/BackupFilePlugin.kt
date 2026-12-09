package com.dayflow.app.backup

import android.app.Activity
import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.IOException
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

private data class BackupWriteSession(
    val uri: Uri,
    val writer: BackupFileDocumentWriter,
)

@CapacitorPlugin(name = "BackupFile")
class BackupFilePlugin : Plugin() {
    @PluginMethod
    fun start(call: PluginCall) {
        val filename = call.getString("filename")
        if (filename == null || !filename.matches(Regex("""^dayflow-backup-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}\.json$"""))) {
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
            val writer = BackupFileDocumentWriter(context, uri)
            val sessionId = UUID.randomUUID().toString()
            sessions[sessionId] = BackupWriteSession(uri, writer)
            call.resolve(JSObject().apply {
                put("sessionId", sessionId)
                put("path", uri.lastPathSegment ?: "DayFlow backup")
            })
        } catch (error: Exception) {
            runCatching { context.contentResolver.delete(uri, null, null) }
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
            session.writer.writeChunk(chunk)
            call.resolve()
        } catch (error: Exception) {
            sessions.remove(sessionId)
            session.writer.cancel()
            runCatching { context.contentResolver.delete(session.uri, null, null) }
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
            val verified = session.writer.finish()
            call.resolve(JSObject().apply {
                put("uri", session.uri.toString())
                put("size", verified.size)
                put("sha256", verified.sha256)
            })
        } catch (error: Exception) {
            session.writer.cancel()
            runCatching { context.contentResolver.delete(session.uri, null, null) }
            call.reject("Could not finish or verify the DayFlow backup file.", error)
        }
    }

    @PluginMethod
    fun cancel(call: PluginCall) {
        val sessionId = call.getString("sessionId")
        if (sessionId != null) {
            sessions.remove(sessionId)?.let { session ->
                session.writer.cancel()
                runCatching { context.contentResolver.delete(session.uri, null, null) }
            }
        }
        call.resolve()
    }

    companion object {
        private const val MAX_CHUNK_CHARACTERS = 48 * 1024
        private val sessions = ConcurrentHashMap<String, BackupWriteSession>()
    }
}
