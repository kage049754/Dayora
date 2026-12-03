package com.dayflow.app.ocr

import android.net.Uri
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean

@CapacitorPlugin(name = "TimetableOcr")
class TimetableOcrPlugin : Plugin() {
    private val cancellations = ConcurrentHashMap<String, AtomicBoolean>()
    private val worker: ExecutorService = Executors.newSingleThreadExecutor { task ->
        Thread(task, "dayflow-timetable-ocr").apply { isDaemon = true }
    }

    @PluginMethod
    fun recognize(call: PluginCall) {
        val scanId = call.getString("scanId")
        val uriValue = call.getString("uri")
        if (scanId.isNullOrBlank() || uriValue.isNullOrBlank()) {
            call.reject("A saved image URI and scan ID are required.", "INVALID_ARGUMENT")
            return
        }

        val cancelled = AtomicBoolean(false)
        cancellations[scanId] = cancelled
        worker.execute {
            if (cancelled.get()) {
                cancellations.remove(scanId)
                call.reject("Scan cancelled.", "SCAN_CANCELLED")
                return@execute
            }
            val uri = Uri.parse(uriValue)
            if (uri.scheme != "file" || uri.path.isNullOrBlank() || !File(uri.path!!).isFile) {
                cancellations.remove(scanId)
                call.reject("The saved timetable image is missing or unsupported.", "UNSUPPORTED_IMAGE")
                return@execute
            }

            val image = try {
                // File IO, image decode, EXIF handling, and OCR setup stay off the UI thread.
                InputImage.fromFilePath(context, uri)
            } catch (error: Exception) {
                cancellations.remove(scanId)
                call.reject("Dayflow could not open this saved image. It may use an unsupported or damaged format.", "UNSUPPORTED_IMAGE", error)
                return@execute
            }

            if (cancelled.get()) {
                cancellations.remove(scanId)
                call.reject("Scan cancelled.", "SCAN_CANCELLED")
                return@execute
            }

            val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            recognizer.process(image)
            .addOnSuccessListener(worker) { result ->
                if (cancelled.get()) {
                    call.reject("Scan cancelled.", "SCAN_CANCELLED")
                } else {
                    val response = JSObject()
                    response.put("text", result.text)
                    val blocks = JSArray()
                    for (block in result.textBlocks) {
                        val blockObject = JSObject()
                        blockObject.put("text", block.text)
                        blockObject.put("box", rectObject(block.boundingBox))
                        val lines = JSArray()
                        for (line in block.lines) {
                            val lineObject = JSObject()
                            lineObject.put("text", line.text)
                            if (line.confidence >= 0f) lineObject.put("confidence", line.confidence.toDouble())
                            else lineObject.put("confidence", null)
                            lineObject.put("box", rectObject(line.boundingBox))
                            lines.put(lineObject)
                        }
                        blockObject.put("lines", lines)
                        blocks.put(blockObject)
                    }
                    response.put("blocks", blocks)
                    call.resolve(response)
                }
            }
            .addOnFailureListener(worker) { error ->
                if (cancelled.get()) call.reject("Scan cancelled.", "SCAN_CANCELLED")
                else call.reject("Offline text recognition failed. Retry with a clearer saved picture.", "RECOGNITION_FAILED", error)
            }
            .addOnCompleteListener(worker) {
                cancellations.remove(scanId)
                recognizer.close()
            }
        }
    }

    @PluginMethod
    fun cancel(call: PluginCall) {
        val scanId = call.getString("scanId")
        if (scanId.isNullOrBlank()) {
            call.reject("A scan ID is required.", "INVALID_ARGUMENT")
            return
        }
        cancellations[scanId]?.set(true)
        call.resolve()
    }

    override fun handleOnDestroy() {
        cancellations.values.forEach { it.set(true) }
        cancellations.clear()
        worker.shutdownNow()
        super.handleOnDestroy()
    }

    private fun rectObject(rect: android.graphics.Rect?): JSObject {
        val result = JSObject()
        if (rect != null) {
            result.put("left", rect.left)
            result.put("top", rect.top)
            result.put("right", rect.right)
            result.put("bottom", rect.bottom)
        }
        return result
    }
}
