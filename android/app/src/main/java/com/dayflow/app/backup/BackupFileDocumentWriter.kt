package com.dayflow.app.backup

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import java.io.IOException
import java.security.MessageDigest

internal data class VerifiedBackupDocument(
    val size: Long,
    val sha256: String,
)

/** Incremental SAF document writer shared by the Capacitor plugin and Android instrumentation tests. */
internal class BackupFileDocumentWriter(
    private val context: Context,
    private val uri: Uri,
) {
    private val output = context.contentResolver.openOutputStream(uri, "w")
        ?: throw IOException("Android could not open the selected file for writing.")
    private val digest = MessageDigest.getInstance("SHA-256")
    private var bytesWritten = 0L
    private var closed = false

    @Synchronized
    fun writeChunk(chunk: String) {
        check(!closed) { "Backup document writer is already closed." }
        val bytes = chunk.toByteArray(Charsets.UTF_8)
        output.write(bytes)
        digest.update(bytes)
        bytesWritten += bytes.size
    }

    @Synchronized
    fun finish(): VerifiedBackupDocument {
        if (closed) throw IOException("Backup document writer is already closed.")
        if (bytesWritten <= 0L) throw IOException("The backup contains no data.")
        output.flush()
        output.close()
        closed = true

        val expectedDigest = digest.digest()
        val verifyDigest = MessageDigest.getInstance("SHA-256")
        var verifiedBytes = 0L
        context.contentResolver.openInputStream(uri)?.use { input ->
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

        val storedSize = context.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)
            ?.use { cursor -> if (cursor.moveToFirst() && !cursor.isNull(0)) cursor.getLong(0) else -1L } ?: -1L
        if (storedSize >= 0 && storedSize != bytesWritten) {
            throw IOException("The saved backup file size does not match the exported data.")
        }

        return VerifiedBackupDocument(
            size = bytesWritten,
            sha256 = expectedDigest.joinToString("") { "%02x".format(it) },
        )
    }

    @Synchronized
    fun cancel() {
        if (!closed) {
            runCatching { output.close() }
            closed = true
        }
    }
}
