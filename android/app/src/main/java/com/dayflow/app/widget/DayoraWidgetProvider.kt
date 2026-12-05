package com.dayflow.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import com.dayflow.app.MainActivity
import com.dayflow.app.R

class DayoraWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
        appWidgetIds.forEach { id ->
            val preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            val views = RemoteViews(context.packageName, R.layout.dayora_widget)
            views.setTextViewText(R.id.widget_headline, preferences.getString(KEY_HEADLINE, "Open Dayora to sync today's plan"))
            views.setTextViewText(R.id.widget_finances, preferences.getString(KEY_FINANCES, "Your spending summary appears here"))
            views.setTextViewText(R.id.widget_savings, preferences.getString(KEY_SAVINGS, "Track your savings goals"))
            val updatedAt = preferences.getString(KEY_UPDATED_AT, "Open app to refresh")
            views.setTextViewText(R.id.widget_updated, "Updated " + updatedAt)

            val launchIntent = Intent(context, MainActivity::class.java).apply {
                action = Intent.ACTION_MAIN
                addCategory(Intent.CATEGORY_LAUNCHER)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                id,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
            manager.updateAppWidget(id, views)
        }
    }

    companion object {
        const val PREFERENCES = "dayora_widget_data"
        const val KEY_HEADLINE = "headline"
        const val KEY_FINANCES = "finances"
        const val KEY_SAVINGS = "savings"
        const val KEY_UPDATED_AT = "updated_at"

        fun updateAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, DayoraWidgetProvider::class.java)
            val ids = manager.getAppWidgetIds(component)
            if (ids.isNotEmpty()) DayoraWidgetProvider().onUpdate(context, manager, ids)
        }
    }
}
