package uk.keystone.study

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

@InvokeArg
class NotifySendArgs {
    var title: String = ""
    var body: String = ""
    var route: String = ""
    var tag: String = ""
}

@InvokeArg
class NotifyScheduleArgs {
    var configJson: String = ""
}

// Shared notification helpers. One channel, so students can tune Keystone in Android settings.
object NotificationHelper {
    const val CHANNEL_ID = "keystone_alerts"
    const val ACTION_TASK_REMINDER = "uk.keystone.study.ACTION_TASK_REMINDER"
    const val PREFS = "keystone_notify"
    private const val REQUEST_CODE_ALARM = 4201

    fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Keystone alerts",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Task reminders, app updates, study nudges and friend requests"
            setShowBadge(true)
        }
        manager.createNotificationChannel(channel)
    }

    fun canPost(context: Context): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    fun show(context: Context, title: String, body: String, route: String, tag: String): Boolean {
        if (title.isBlank() || !canPost(context)) return false
        return try {
            ensureChannel(context)
            val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
                ?: Intent(context, MainActivity::class.java)
            launch.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            if (route.isNotBlank()) launch.putExtra(WidgetStore.ROUTE_EXTRA, route)
            val id = if (tag.isNotBlank()) tag.hashCode() else 2001
            val pending = PendingIntent.getActivity(
                context,
                id,
                launch,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_keystone)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setContentIntent(pending)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .build()
            NotificationManagerCompat.from(context).notify(id, notification)
            true
        } catch (e: SecurityException) {
            false
        } catch (e: Exception) {
            false
        }
    }

    // Schedule ONE inexact repeating alarm at the chosen hour. Inexact alarms are batched by
    // Android, so they cost almost no battery. No alarm is set while the task reminder is off.
    fun reschedule(context: Context) {
        val prefs = prefs(context)
        val config = try {
            JSONObject(prefs.getString("config", "{}") ?: "{}")
        } catch (e: Exception) {
            JSONObject()
        }
        val enabled = config.optBoolean("enabled", false)
        val alarmManager = context.getSystemService(AlarmManager::class.java)
        val intent = Intent(context, NotificationReceiver::class.java).setAction(ACTION_TASK_REMINDER)
        val pending = PendingIntent.getBroadcast(
            context,
            REQUEST_CODE_ALARM,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager?.cancel(pending)
        if (!enabled || alarmManager == null) return
        val hour = config.optInt("taskHour", 17).coerceIn(0, 23)
        val next = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) add(Calendar.DAY_OF_YEAR, 1)
        }
        try {
            alarmManager.setInexactRepeating(
                AlarmManager.RTC_WAKEUP,
                next.timeInMillis,
                AlarmManager.INTERVAL_DAY,
                pending
            )
        } catch (e: Exception) {
            // Some ROMs limit repeating alarms; fall back to a single inexact alarm.
            try {
                alarmManager.set(AlarmManager.RTC_WAKEUP, next.timeInMillis, pending)
            } catch (ignored: Exception) {
            }
        }
    }
}

// Daily task digest and alarm rescheduling. Reads the last widget snapshot (no WebView needed).
class NotificationReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_TIME_CHANGED || action == Intent.ACTION_TIMEZONE_CHANGED) {
            NotificationHelper.reschedule(context)
            return
        }
        if (action != NotificationHelper.ACTION_TASK_REMINDER) return
        try {
            val prefs = NotificationHelper.prefs(context)
            val config = JSONObject(prefs.getString("config", "{}") ?: "{}")
            if (!config.optBoolean("enabled", true)) return
            val now = Calendar.getInstance()
            val hour = now.get(Calendar.HOUR_OF_DAY)
            if (config.optBoolean("quiet", true)) {
                val start = config.optInt("quietStart", 22).coerceIn(0, 23)
                val end = config.optInt("quietEnd", 7).coerceIn(0, 23)
                if (start != end) {
                    val quiet = if (start < end) hour >= start && hour < end else hour >= start || hour < end
                    if (quiet) return
                }
            }
            val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
            if (prefs.getString("last_digest_day", "") == today) return
            val raw = WidgetStore.readData(context)
            if (raw.isBlank()) return
            val snapshot = JSONObject(raw)
            val tasks = snapshot.optJSONArray("tasks") ?: JSONArray()
            val overdue = ArrayList<String>()
            val dueToday = ArrayList<String>()
            for (i in 0 until tasks.length()) {
                val task = tasks.optJSONObject(i) ?: continue
                val due = task.optString("due", "")
                if (due.isBlank()) continue
                val title = task.optString("title", "Task")
                if (due < today) overdue.add(title) else if (due == today) dueToday.add(title)
            }
            val total = overdue.size + dueToday.size
            if (total == 0) return
            val names = (overdue + dueToday).take(2).joinToString(" · ")
            val more = if (total > 2) " and " + (total - 2) + " more" else ""
            val body = (if (overdue.isNotEmpty()) overdue.size.toString() + " overdue, " else "") +
                total.toString() + (if (total == 1) " task due: " else " tasks due: ") + names + more + "."
            val posted = NotificationHelper.show(context, "Homework check-in", body, "tasks", "tasks-" + today)
            if (posted) prefs.edit().putString("last_digest_day", today).apply()
        } catch (e: Exception) {
            // Never crash the receiver: a missed reminder is better than a force close.
        }
    }
}

object NotificationScheduler {
    fun schedule(context: Context, configJson: String) {
        NotificationHelper.prefs(context).edit().putString("config", configJson).apply()
        NotificationHelper.reschedule(context)
    }
}

@TauriPlugin
class NotificationPlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun send(invoke: Invoke) {
        val args = invoke.parseArgs(NotifySendArgs::class.java)
        val shown = NotificationHelper.show(activity, args.title, args.body, args.route, args.tag)
        val ret = JSObject()
        ret.put("shown", shown)
        invoke.resolve(ret)
    }

    @Command
    fun requestPermission(invoke: Invoke) {
        val ret = JSObject()
        if (Build.VERSION.SDK_INT < 33 || NotificationHelper.canPost(activity)) {
            ret.put("granted", true)
            invoke.resolve(ret)
            return
        }
        try {
            androidx.core.app.ActivityCompat.requestPermissions(
                activity,
                arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                4301
            )
            ret.put("granted", false)
            ret.put("asked", true)
        } catch (e: Exception) {
            ret.put("granted", false)
            ret.put("asked", false)
        }
        invoke.resolve(ret)
    }

    @Command
    fun schedule(invoke: Invoke) {
        val args = invoke.parseArgs(NotifyScheduleArgs::class.java)
        try {
            NotificationScheduler.schedule(activity, args.configJson)
            val ret = JSObject()
            ret.put("ok", true)
            invoke.resolve(ret)
        } catch (e: Exception) {
            invoke.reject(e.message ?: "Could not schedule the task reminder.")
        }
    }
}
