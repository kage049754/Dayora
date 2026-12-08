package com.dayflow.app.backup

import android.os.Build
import android.provider.MediaStore
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class BackupFileStorageTest {
    @Test
    fun writesCompleteJsonToSharedDocumentsAndCanReadItBack() {
        assumeTrue("Shared MediaStore Documents path requires Android 10+", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val filename = "dayflow-backup-2026-12-08-12-34-56.json"
        val json = "{\"format\":\"dayora-backup\",\"version\":2,\"data\":{}}"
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

    @Test(expected = IllegalArgumentException::class)
    fun rejectsUnsafeBackupFilename() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        BackupFileStorage.save(context, "../../outside.json", "{}")
    }
}
