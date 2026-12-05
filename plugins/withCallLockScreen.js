// A ringing call opens MainActivity from the full-screen notification. This lets it show over the lock
// screen for that launch. MainActivity is the whole app, so JS (packages/ui/src/call.tsx) covers it with
// the call screen while locked and releases it when the call ends (modules/call-lock).
// The intent must name a call that this app is ringing right now: another app can start MainActivity with
// any extras, but it cannot post a notification on our channel.
const { withMainActivity } = require('expo/config-plugins');

const METHODS = `
  private fun showOverLockScreenForCall(intent: android.content.Intent?) {
    if (android.os.Build.VERSION.SDK_INT < 27) return
    val id = intent?.getBundleExtra("notification")?.getString("id") ?: return
    val manager = getSystemService(android.app.NotificationManager::class.java) ?: return
    val ringing = manager.activeNotifications.any {
      it.id == id.hashCode() && it.notification.channelId == "incoming_calls"
    }
    if (!ringing) return
    setShowWhenLocked(true)
    setTurnScreenOn(true)
  }

  override fun onNewIntent(intent: android.content.Intent) {
    showOverLockScreenForCall(intent)
    super.onNewIntent(intent)
  }

  override fun onStop() {
    super.onStop()
    if (android.os.Build.VERSION.SDK_INT >= 27) {
      setShowWhenLocked(false)
      setTurnScreenOn(false)
    }
  }
`;

module.exports = (config) => withMainActivity(config, (c) => {
  let src = c.modResults.contents;
  if (src.includes('showOverLockScreenForCall')) return c;
  const onCreate = /super\.onCreate\((null|savedInstanceState)\)/;
  const classStart = /class MainActivity\s*:\s*ReactActivity\(\)\s*\{/;
  if (!onCreate.test(src) || !classStart.test(src) || src.includes('fun onNewIntent') || src.includes('fun onStop')) {
    throw new Error('withCallLockScreen: MainActivity.kt is not in the expected shape.');
  }
  src = src.replace(onCreate, (m) => `showOverLockScreenForCall(intent)\n    ${m}`);
  c.modResults.contents = src.replace(classStart, (m) => `${m}${METHODS}`);
  return c;
});
