package com.dayflow.app.backup

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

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

        Thread {
            try {
                val saved = BackupFileStorage.save(context, filename, content)
                call.resolve(JSObject().apply {
                    put("uri", saved.uri.toString())
                    put("size", saved.size)
                    put("path", saved.path)
                })
            } catch (error: Exception) {
                call.reject("Could not save the DayFlow backup file.", error)
            }
        }.start()
    }
}
