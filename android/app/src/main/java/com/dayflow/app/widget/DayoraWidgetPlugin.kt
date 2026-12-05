package com.dayflow.app.widget

import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "DayoraWidget")
class DayoraWidgetPlugin : Plugin() {
    @PluginMethod
    fun updateWidget(call: PluginCall) {
        val preferences = context.getSharedPreferences(DayoraWidgetProvider.PREFERENCES, 0)
        preferences.edit()
            .putString(DayoraWidgetProvider.KEY_HEADLINE, call.getString("headline") ?: "Open Dayora to sync today's plan")
            .putString(DayoraWidgetProvider.KEY_FINANCES, call.getString("finances") ?: "")
            .putString(DayoraWidgetProvider.KEY_SAVINGS, call.getString("savings") ?: "")
            .putString(DayoraWidgetProvider.KEY_UPDATED_AT, call.getString("updatedAt") ?: "")
            .apply()
        DayoraWidgetProvider.updateAll(context)
        call.resolve()
    }
}
