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
            .putString(DayoraWidgetProvider.KEY_HEADLINE, call.getString("headline") ?: "Open DayFlow to sync today's plan")
            .putString(DayoraWidgetProvider.KEY_CLASSES, call.getString("classes") ?: "No classes scheduled today")
            .putString(DayoraWidgetProvider.KEY_TASKS, call.getString("tasks") ?: "No pending tasks")
            .putString(DayoraWidgetProvider.KEY_FINANCES, call.getString("finances") ?: "")
            .putString(DayoraWidgetProvider.KEY_SAVINGS, call.getString("savings") ?: "")
            .putString(DayoraWidgetProvider.KEY_UPDATED_AT, call.getString("updatedAt") ?: "")
            .apply()
        DayoraWidgetProvider.updateAll(context)
        call.resolve()
    }

    @PluginMethod
    fun configureWidget(call: PluginCall) {
        context.getSharedPreferences(DayoraWidgetProvider.PREFERENCES, 0).edit()
            .putBoolean(DayoraWidgetProvider.KEY_HIDE_MONEY, call.getBoolean("hideMoney", false) ?: false)
            .apply()
        DayoraWidgetProvider.updateAll(context)
        call.resolve()
    }
}
