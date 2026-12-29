package uk.keystone.study

import android.app.Activity
import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Calendar
import java.util.concurrent.TimeUnit

// Closed-app background check for Android (WorkManager).
//
// Design goals: tiny battery cost and no surprises.
//  - One periodic job, about every 6 hours. WorkManager batches it with other apps' jobs.
//  - Needs a network connection and skips when the battery is low. No wake-locks, no
//    foreground service, no polling loop, no push service.
//  - One small GET /api/inbox request per run. It sends nothing when nothing is new.
//  - Quiet hours silence friend and update alerts; admin alerts stay on because they are rare.
//  - Invalid or missing sign-in stops the job until the app signs in again.
//  - The daily task reminder stays on its own single inexact alarm in NotificationPlugin.kt.

@InvokeArg
class BackgroundConfigureArgs {
    var configJson: String = ""
}

object BackgroundStore {
    private const val PREFS = "keystone_background"
    const val WORK_NAME = "keystone_inbox_check"
    const val PERIOD_HOURS = 6L
    private const val SEEN_MAX = 80

    fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun readConfig(context: Context): JSONObject = try {
        JSONObject(prefs(context).getString("config", "{}") ?: "{}")
    } catch (e: Exception) {
        JSONObject()
    }

    fun saveConfig(context: Context, json: String) {
        val next = try {
            JSONObject(json)
        } catch (e: Exception) {
            JSONObject()
        }
        val p = prefs(context)
        val token = next.optString("token", "")
        if (p.getString("token", "") != token) {
            // A different account signed in: forget the old cursor and dedupe list.
            p.edit()
                .putString("token", token)
                .putLong("since", 0L)
                .putString("seen", "[]")
                .putString("last_update", "")
                .apply()
        }
        p.edit().putString("config", json).apply()
        BackgroundScheduler.apply(context)
    }

    private fun readSeen(context: Context): JSONArray = try {
        JSONArray(prefs(context).getString("seen", "[]") ?: "[]")
    } catch (e: Exception) {
        JSONArray()
    }

    fun isSeen(context: Context, key: String): Boolean {
        val arr = readSeen(context)
        for (i in 0 until arr.length()) {
            if (arr.optString(i, "") == key) return true
        }
        return false
    }

    fun markSeen(context: Context, key: String) {
        val arr = readSeen(context)
        val keep = ArrayList<String>()
        for (i in 0 until arr.length()) {
            val item = arr.optString(i, "")
            if (item.isNotBlank() && item != key) keep.add(item)
        }
        keep.add(key)
        val trimmed = if (keep.size > SEEN_MAX) keep.subList(keep.size - SEEN_MAX, keep.size) else keep
        prefs(context).edit().putString("seen", JSONArray(trimmed).toString()).apply()
    }

    fun quietNow(config: JSONObject): Boolean {
        if (!config.optBoolean("quiet", true)) return false
        val start = config.optInt("quietStart", 22).coerceIn(0, 23)
        val end = config.optInt("quietEnd", 7).coerceIn(0, 23)
        if (start == end) return false
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        return if (start < end) hour >= start && hour < end else hour >= start || hour < end
    }
}

object BackgroundScheduler {
    fun apply(context: Context) {
        val config = BackgroundStore.readConfig(context)
        val enabled = config.optBoolean("enabled", false) &&
            config.optString("token", "").isNotBlank() &&
            config.optString("serverUrl", "").isNotBlank()
        try {
            val manager = WorkManager.getInstance(context)
            if (!enabled) {
                manager.cancelUniqueWork(BackgroundStore.WORK_NAME)
                return
            }
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .setRequiresBatteryNotLow(true)
                .build()
            val request = PeriodicWorkRequest.Builder(
                KeystoneBackgroundWorker::class.java,
                BackgroundStore.PERIOD_HOURS,
                TimeUnit.HOURS
            )
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.MINUTES)
                .build()
            // UPDATE keeps the original schedule, so changing a switch never resets the timer.
            manager.enqueueUniquePeriodicWork(
                BackgroundStore.WORK_NAME,
                ExistingPeriodicWorkPolicy.UPDATE,
                request
            )
        } catch (e: Exception) {
            // WorkManager is unavailable on a few ROMs. The app still checks while open.
        }
    }
}

class KeystoneBackgroundWorker(appContext: Context, params: WorkerParameters) : Worker(appContext, params) {
    override fun doWork(): Result {
        val context = applicationContext
        return try {
            val config = BackgroundStore.readConfig(context)
            if (!config.optBoolean("enabled", false)) return Result.success()
            val token = config.optString("token", "")
            val server = config.optString("serverUrl", "").trim().trimEnd('/')
            if (token.isBlank() || server.isBlank()) return Result.success()

            val prefs = BackgroundStore.prefs(context)
            val since = prefs.getLong("since", 0L)
            var url = server + "/api/inbox?platform=android&version=" + URLEncoder.encode(appVersion(context), "UTF-8")
            if (since > 0L) url += "&since=" + since

            val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8000
                readTimeout = 8000
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Authorization", "Bearer " + token)
                setRequestProperty("User-Agent", "Keystone-Android-Background")
            }
            try {
                val code = conn.responseCode
                if (code == 401 || code == 403) {
                    // Sign-in expired or revoked: stop polling quietly until the app signs in again.
                    BackgroundStore.saveConfig(context, JSONObject(config.toString()).put("enabled", false).toString())
                    return Result.success()
                }
                if (code != 200) return Result.success()
                val text = conn.inputStream.bufferedReader().use { it.readText() }
                val data = JSONObject(text)
                val advance = handle(context, config, data)
                val serverTime = data.optLong("server_time", 0L)
                if (advance && serverTime > 0L) prefs.edit().putLong("since", serverTime).apply()
                // Remember whether anything was new so Android can show the app as active in battery stats.
                prefs.edit().putLong("last_run", System.currentTimeMillis()).apply()
            } finally {
                conn.disconnect()
            }
            Result.success()
        } catch (e: Exception) {
            // Offline, slow server or bad JSON: stay quiet and try again at the next period.
            Result.success()
        }
    }

    private fun appVersion(context: Context): String = try {
        context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: ""
    } catch (e: Exception) {
        ""
    }

    /** Returns true when the inbox cursor may move forward to the server time. */
    private fun handle(context: Context, config: JSONObject, data: JSONObject): Boolean {
        val prefs = BackgroundStore.prefs(context)
        val quiet = BackgroundStore.quietNow(config)
        val socialOn = config.optBoolean("social", true)
        // During quiet hours we keep the cursor so friend accepts and updates are not lost;
        // they arrive at the first allowed check.
        val advance = !(quiet && (socialOn || config.optBoolean("updates", true)))

        if (socialOn && !quiet) {
            val requests = data.optJSONArray("friend_requests") ?: JSONArray()
            val names = ArrayList<String>()
            for (i in 0 until requests.length()) {
                val row = requests.optJSONObject(i) ?: continue
                val id = row.optString("id", "")
                if (id.isBlank()) continue
                val key = "req:" + id
                if (BackgroundStore.isSeen(context, key)) continue
                BackgroundStore.markSeen(context, key)
                names.add(row.optString("name", "A student"))
            }
            if (names.size == 1) {
                NotificationHelper.show(
                    context,
                    "New friend request",
                    names[0] + " wants to add you. Open Friends to accept or decline.",
                    "friends",
                    "bg-req-" + names[0]
                )
            } else if (names.size > 1) {
                val shown = names.take(2).joinToString(" and ")
                val more = if (names.size > 2) " and " + (names.size - 2) + " more" else ""
                NotificationHelper.show(
                    context,
                    names.size.toString() + " new friend requests",
                    shown + more + " want to add you. Open Friends to accept or decline.",
                    "friends",
                    "bg-req-batch-" + names.size
                )
            }

            val accepts = data.optJSONArray("friend_accepts") ?: JSONArray()
            for (i in 0 until accepts.length()) {
                val row = accepts.optJSONObject(i) ?: continue
                val id = row.optString("id", "")
                if (id.isBlank()) continue
                val key = "acc:" + id
                if (BackgroundStore.isSeen(context, key)) continue
                BackgroundStore.markSeen(context, key)
                NotificationHelper.show(
                    context,
                    "Friend request accepted",
                    row.optString("name", "Your friend") + " accepted your friend request.",
                    "friends",
                    "bg-acc-" + id
                )
            }
        }

        if (config.optBoolean("updates", true) && !quiet) {
            val update = data.optJSONObject("update")
            if (update != null && update.optBoolean("available", false)) {
                val latest = update.optString("latest_version", "")
                if (latest.isNotBlank() && prefs.getString("last_update", "") != latest) {
                    prefs.edit().putString("last_update", latest).apply()
                    NotificationHelper.show(
                        context,
                        "Keystone update ready",
                        "Version " + latest + " is available for Android. Open Keystone to install it.",
                        "settings",
                        "bg-update-" + latest
                    )
                }
            }
        }

        // Admin alerts are rare and important: they bypass quiet hours.
        if (config.optBoolean("admin", false)) {
            val admin = data.optJSONObject("admin")
            if (admin != null) {
                val bucket = data.optLong("server_time", 0L) / 21600000L
                val fresh = admin.optInt("new_feedback", 0)
                if (fresh > 0) {
                    val key = "fb:" + fresh + ":" + bucket
                    if (!BackgroundStore.isSeen(context, key)) {
                        BackgroundStore.markSeen(context, key)
                        val title = if (fresh == 1) "New feedback" else fresh.toString() + " new feedback messages"
                        val body = (if (fresh == 1) "A student sent" else "Students sent") + " feedback. Open the admin panel to read it."
                        NotificationHelper.show(context, title, body, "admin", "bg-admin-fb")
                    }
                }
                val reports = admin.optInt("open_reports", 0)
                if (reports > 0) {
                    val key = "rep:" + reports + ":" + bucket
                    if (!BackgroundStore.isSeen(context, key)) {
                        BackgroundStore.markSeen(context, key)
                        val title = if (reports == 1) "Open safety report" else reports.toString() + " open safety reports"
                        NotificationHelper.show(context, title, "A student reported an account. Open the admin panel to review it.", "admin", "bg-admin-rep")
                    }
                }
            }
        }
        return advance
    }
}

@TauriPlugin
class BackgroundPlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun configure(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(BackgroundConfigureArgs::class.java)
            BackgroundStore.saveConfig(activity, args.configJson)
            val ret = JSObject()
            ret.put("ok", true)
            invoke.resolve(ret)
        } catch (e: Exception) {
            invoke.reject(e.message ?: "Could not configure background sync.")
        }
    }
}
