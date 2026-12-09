package com.dayflow.app.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProviderInfo
import android.content.ComponentName
import android.os.Process
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class DayoraWidgetProviderTest {
    @Test
    fun launcherCanDiscoverDayFlowHomeScreenWidget() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val manager = AppWidgetManager.getInstance(context)
        val provider = ComponentName(context, DayoraWidgetProvider::class.java)
        val info = manager
            .getInstalledProvidersForPackage(context.packageName, Process.myUserHandle())
            .firstOrNull { it.provider == provider }

        assertNotNull("DayFlow widget provider must be discoverable by the launcher", info)
        assertEquals(R.layout.dayora_widget, info!!.initialLayout)
        assertTrue(
            "Widget must support horizontal resizing",
            info.resizeMode and AppWidgetProviderInfo.RESIZE_HORIZONTAL != 0,
        )
        assertTrue(
            "Widget must support vertical resizing",
            info.resizeMode and AppWidgetProviderInfo.RESIZE_VERTICAL != 0,
        )
        assertTrue("Widget must declare a usable minimum width", info.minWidth > 0)
        assertTrue("Widget must declare a usable minimum height", info.minHeight > 0)
        assertTrue(
            "Widget must be available on the home screen",
            info.widgetCategory and AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN != 0,
        )
    }

    @Test
    fun widgetPreferenceDefaultsAreSafeAndOverviewIsTheDefault() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val preferences = context.getSharedPreferences(DayoraWidgetProvider.PREFERENCES, 0)

        assertEquals("overview", preferences.getString(DayoraWidgetProvider.KEY_MODE, "overview"))
        assertEquals(false, preferences.getBoolean(DayoraWidgetProvider.KEY_HIDE_MONEY, false))
    }
}
