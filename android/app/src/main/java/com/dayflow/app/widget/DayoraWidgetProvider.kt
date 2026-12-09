package com.dayflow.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.dayflow.app.MainActivity
import com.dayflow.app.R

abstract class DayoraWidgetProvider : AppWidgetProvider() {
    protected abstract val widgetMode: String

    override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
        appWidgetIds.forEach { id -> renderWidget(context, manager, id) }
    }

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
        renderWidget(context, manager, appWidgetId)
    }

    private fun renderWidget(context: Context, manager: AppWidgetManager, id: Int) {
        val preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
        val views = RemoteViews(context.packageName, R.layout.dayora_widget)
        val options = manager.getAppWidgetOptions(id)
        val minWidth = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
        val minHeight = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 120)
        val compact = minWidth < 220 || minHeight < 110
        val medium = !compact && (minWidth < 300 || minHeight < 170)
        val hideMoney = preferences.getBoolean(KEY_HIDE_MONEY, false)

        val headline = preferences.getString(KEY_HEADLINE, "Open DayFlow to sync today's plan").orEmpty()
        val classes = preferences.getString(KEY_CLASSES, "No classes scheduled today").orEmpty()
        val tasks = preferences.getString(KEY_TASKS, "No pending tasks").orEmpty()
        val finances = if (hideMoney) "Wallet amounts hidden" else preferences.getString(KEY_FINANCES, "Your spending summary appears here").orEmpty()
        val savings = if (hideMoney) "Savings amounts hidden" else preferences.getString(KEY_SAVINGS, "Track your savings goals").orEmpty()

        views.setTextViewText(R.id.widget_headline, when (widgetMode) {
            "classes" -> "Class Schedule"
            "tasks" -> "Tasks"
            "wallet" -> "Wallet"
            "savings" -> "Savings"
            else -> headline
        })
        views.setTextViewText(R.id.widget_classes, classes)
        views.setTextViewText(R.id.widget_tasks, tasks)
        views.setTextViewText(R.id.widget_finances, finances)
        views.setTextViewText(R.id.widget_savings, savings)
        views.setTextViewText(R.id.widget_updated, "Updated " + preferences.getString(KEY_UPDATED_AT, "when app opens"))

        views.setViewVisibility(R.id.widget_headline, View.VISIBLE)
        views.setViewVisibility(R.id.widget_classes, if (widgetMode == "overview" || widgetMode == "classes") View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_tasks, if (widgetMode == "overview" || widgetMode == "tasks") View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_finances, if (widgetMode == "overview" || widgetMode == "wallet") View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_savings, if (widgetMode == "overview" || widgetMode == "savings") View.VISIBLE else View.GONE)

        // Keep the selected widget's primary information visible at every size.
        if (widgetMode == "overview" && compact) {
            views.setViewVisibility(R.id.widget_tasks, View.GONE)
            views.setViewVisibility(R.id.widget_finances, View.GONE)
            views.setViewVisibility(R.id.widget_savings, View.GONE)
        } else if (widgetMode == "overview" && medium) {
            views.setViewVisibility(R.id.widget_savings, View.GONE)
        }

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_MAIN
            addCategory(Intent.CATEGORY_LAUNCHER)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context, id, launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
        manager.updateAppWidget(id, views)
    }

    companion object {
        const val PREFERENCES = "dayora_widget_data"
        const val KEY_HEADLINE = "headline"
        const val KEY_CLASSES = "classes"
        const val KEY_TASKS = "tasks"
        const val KEY_FINANCES = "finances"
        const val KEY_SAVINGS = "savings"
        const val KEY_UPDATED_AT = "updated_at"
        const val KEY_HIDE_MONEY = "hide_money"

        fun updateAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            listOf(
                DayoraOverviewWidgetProvider::class.java to DayoraOverviewWidgetProvider(),
                DayoraClassScheduleWidgetProvider::class.java to DayoraClassScheduleWidgetProvider(),
                DayoraTasksWidgetProvider::class.java to DayoraTasksWidgetProvider(),
                DayoraWalletWidgetProvider::class.java to DayoraWalletWidgetProvider(),
                DayoraSavingsWidgetProvider::class.java to DayoraSavingsWidgetProvider(),
            ).forEach { (providerClass, provider) ->
                val component = ComponentName(context, providerClass)
                val ids = manager.getAppWidgetIds(component)
                if (ids.isNotEmpty()) provider.onUpdate(context, manager, ids)
            }
        }
    }
}

class DayoraOverviewWidgetProvider : DayoraWidgetProvider() {
    override val widgetMode = "overview"
}

class DayoraClassScheduleWidgetProvider : DayoraWidgetProvider() {
    override val widgetMode = "classes"
}

class DayoraTasksWidgetProvider : DayoraWidgetProvider() {
    override val widgetMode = "tasks"
}

class DayoraWalletWidgetProvider : DayoraWidgetProvider() {
    override val widgetMode = "wallet"
}

class DayoraSavingsWidgetProvider : DayoraWidgetProvider() {
    override val widgetMode = "savings"
}
