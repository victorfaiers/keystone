package uk.keystone.study

import android.app.Activity
import android.content.ComponentName
import android.content.pm.PackageManager
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class SetAppIconArgs {
    lateinit var icon: String
}

// Switches the enabled launcher <activity-alias> so Android shows the chosen Keystone icon.
// The alias names must match APP_ICON_VARIANTS in scripts/patch-android.mjs.
@TauriPlugin
class AppIconPlugin(private val activity: Activity) : Plugin(activity) {
    private val variants = listOf("midnight", "paper", "amber", "pine", "cobalt", "plum", "rose")

    // Resolve the alias in the same package as MainActivity, so an application id suffix never breaks it.
    private val aliasBase = MainActivity::class.java.name.removeSuffix("MainActivity")

    private fun aliasFor(key: String): ComponentName {
        val suffix = key.replaceFirstChar { it.uppercase() }
        return ComponentName(activity.packageName, aliasBase + "MainActivityIcon" + suffix)
    }

    private fun isEnabled(key: String): Boolean {
        val state = activity.packageManager.getComponentEnabledSetting(aliasFor(key))
        return state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED ||
            (state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && key == variants.first())
    }

    @Command
    fun getAppIcon(invoke: Invoke) {
        try {
            val ret = JSObject()
            ret.put("icon", variants.firstOrNull { isEnabled(it) } ?: variants.first())
            invoke.resolve(ret)
        } catch (e: Exception) {
            invoke.reject(e.message ?: "Could not read the app icon.")
        }
    }

    @Command
    fun setAppIcon(invoke: Invoke) {
        val args = invoke.parseArgs(SetAppIconArgs::class.java)
        val key = args.icon.trim().lowercase()
        if (!variants.contains(key)) {
            invoke.reject("Unknown app icon.")
            return
        }
        try {
            val pm = activity.packageManager
            // Turn the chosen alias on first, so the launcher always has an entry, then turn the others off.
            pm.setComponentEnabledSetting(aliasFor(key), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP)
            for (other in variants) {
                if (other == key) continue
                pm.setComponentEnabledSetting(aliasFor(other), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP)
            }
            val ret = JSObject()
            ret.put("icon", key)
            ret.put("changed", true)
            invoke.resolve(ret)
        } catch (e: Exception) {
            invoke.reject(e.message ?: "Could not change the app icon.")
        }
    }
}
