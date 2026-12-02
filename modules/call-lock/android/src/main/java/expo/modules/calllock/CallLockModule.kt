package expo.modules.calllock

import android.app.KeyguardManager
import android.content.Context
import android.os.Build
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// A ringing call shows the app over the lock screen (plugins/withCallLockScreen.js). JS uses this to
// limit what is visible there to the call, and to hand the phone back to its lock screen afterwards.
class CallLockModule : Module() {
  private fun locked() =
    (appContext.reactContext?.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager)?.isKeyguardLocked == true

  override fun definition() = ModuleDefinition {
    Name("CallLock")

    // True while the app is on screen although the phone is locked.
    Function("isOverLock") {
      val owner = appContext.currentActivity as? LifecycleOwner
      locked() && owner?.lifecycle?.currentState?.isAtLeast(Lifecycle.State.STARTED) == true
    }

    AsyncFunction("release") {
      appContext.currentActivity?.let { activity ->
        if (Build.VERSION.SDK_INT >= 27) {
          activity.setShowWhenLocked(false)
          activity.setTurnScreenOn(false)
        }
        if (locked()) activity.moveTaskToBack(true)
      }
      Unit
    }.runOnQueue(Queues.MAIN)
  }
}
