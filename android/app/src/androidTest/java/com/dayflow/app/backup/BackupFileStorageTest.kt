package com.dayflow.app.backup

import android.content.ContentValues
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.IOException
import java.security.MessageDigest

@RunWith(AndroidJUnit4::class)
class BackupFileStorageTest {
    @Test
    fun writesCompleteJsonToSharedDocumentsAndCanReadItBack() {
        assumeTrue("Shared MediaStore Documents path requires Android 10+", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val filename = "dayflow-backup-2026-12-08-12-34-56.json"
        val json = "{\\"format\\":\\"dayora-backup\\",\\"version\\":2,\\"data\\":{}}"
        val saved = BackupFileStorage.save(context, filename, json)

        try {
            assertEquals("Documents/DayFlow/$filename", saved.path)
            assertEquals(json.toByteArray(Charsets.UTF_8).size.toLong(), saved.size)
            val restoredText = context.contentResolver.openInputStream(saved.uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
            assertEquals(json, restoredText)
            context.contentResolver.query(
                saved.uri,
                arrayOf(MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.MIME_TYPE, MediaStore.MediaColumns.RELATIVE_PATH),
                null,
                null,
                null,
            )?.use { cursor ->
                assertTrue(cursor.moveToFirst())
                assertEquals(filename, cursor.getString(cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.DISPLAY_NAME)))
                assertEquals("application/json", cursor.getString(cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.MIME_TYPE)))
                assertTrue(cursor.getString(cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.RELATIVE_PATH)).startsWith("Documents/DayFlow"))
            } ?: throw AssertionError("Saved backup document could not be queried.")
        } finally {
            context.contentResolver.delete(saved.uri, null, null)
        }
    }

    @Test
    fun incrementallyWritesLargeUnicodeBackupAndVerifiesExactReadBack() {
        assumeTrue("Shared MediaStore Documents path requires Android 10+", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val filename = "dayflow-backup-2026-12-08-12-35-56.json"
        val uri = createTestDocument(context, filename)
        val writer = BackupFileDocumentWriter(context, uri)
        val json = ("{\\"note\\":\\"DayFlow backup 😀 café\\",\\"payload\\":\\"" + "x".repeat(1024) + "\\"},").repeat(1500)

        try {
            var offset = 0
            while (offset < json.length) {
                var end = minOf(offset + 48 * 1024, json.length)
                if (end < json.length && json[end - 1].isHighSurrogate() && json[end].isLowSurrogate()) end -= 1
                writer.writeChunk(json.substring(offset, end))
                offset = end
            }

            val verified = writer.finish()
            val expected = json.toByteArray(Charsets.UTF_8)
            assertEquals(expected.size.toLong(), verified.size)
            assertEquals(
                MessageDigest.getInstance("SHA-256").digest(expected).joinToString("") { "%02x".format(it) },
                verified.sha256,
            )
            val restored = context.contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
            assertEquals(json, restored)
        } finally {
            writer.cancel()
            context.contentResolver.delete(uri, null, null)
        }
    }

    @Test
    fun refusesToMarkAnEmptyBackupAsComplete() {
        assumeTrue("Shared MediaStore Documents path requires Android 10+", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val uri = createTestDocument(context, "dayflow-backup-2026-12-08-12-36-56.json")
        val writer = BackupFileDocumentWriter(context, uri)
        try {
            try {
                writer.finish()
                throw AssertionError("An empty backup must not be accepted.")
            } catch (expected: IOException) {
                assertTrue(expected.message.orEmpty().contains("no data"))
            }
        } finally {
            writer.cancel()
            context.contentResolver.delete(uri, null, null)
        }
    }

    @Test(expected = IllegalArgumentException::class)
    fun rejectsUnsafeBackupFilename() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        BackupFileStorage.save(context, "../../outside.json", "{}")
    }

    private fun createTestDocument(context: android.content.Context, filename: String) =
        context.contentResolver.insert(
            MediaStore.Files.getContentUri("external"),
            ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, filename)
                put(MediaStore.MediaColumns.MIME_TYPE, "application/json")
                put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOCUMENTS + "/DayFlow")
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            },
        ) ?: throw AssertionError("Could not create a test backup document.")
}
