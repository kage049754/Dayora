package com.dayflow.app.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProviderInfo
import android.content.ComponentName
import android.os.Process
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.dayflow.app.R
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class DayoraWidgetProviderTest {
    @Test
    fun launcherCanDiscoverAllFiveIndependentDayFlowWidgets() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val manager = AppWidgetManager.getInstance(context)
        val providers = listOf(
            DayoraWidgetProviderOverview::class.java to R.string.dayora_widget_overview_description,
            DayoraClassScheduleWidgetProvider::class.java to R.string.dayora_widget_classes_description,
            DayoraTasksWidgetProvider::class.java to R.string.dayora_widget_tasks_description,
            DayoraWalletWidgetProvider::class.java to R.string.dayora_widget_wallet_description,
            DayoraSavingsWidgetProvider::class.java to R.string.dayora_widget_savings_description,
        )
        val installed = manager.getInstalledProvidersForPackage(context.packageName, Process.myUserHandle())

        assertEquals("DayFlow must expose five distinct widget provider entries", 5, providers.size)
        providers.forEach { (providerClass, _) ->
            val component = ComponentName(context, providerClass)
            val info = installed.firstOrNull { it.provider == component }
            assertNotNull("Launcher must discover ${providerClass.simpleName}", info)
            assertEquals(R.layout.dayora_widget, info!!.initialLayout)
            assertTrue("Widget must support horizontal resizing", info.resizeMode and AppWidgetProviderInfo.RESIZE_HORIZONTAL != 0)
            assertTrue("Widget must support vertical resizing", info.resizeMode and AppWidgetProviderInfo.RESIZE_VERTICAL != 0)
            assertTrue("Widget must declare a usable minimum width", info.minWidth > 0)
            assertTrue("Widget must declare a usable minimum height", info.minHeight > 0)
            assertTrue("Widget must be available on the home screen", info.widgetCategory and AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN != 0)
        }
    }

    @Test
    fun widgetPrivacyDefaultsToShowingAmounts() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val preferences = context.getSharedPreferences(DayoraWidgetProvider.PREFERENCES, 0)
        assertEquals(false, preferences.getBoolean(DayoraWidgetProvider.KEY_HIDE_MONEY, false))
    }
}
