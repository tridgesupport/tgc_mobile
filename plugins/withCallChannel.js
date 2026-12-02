// Creates the channel incoming calls ring on, with the phone's own ringtone at ringer volume. It is made
// natively because react-native-notify-kit channels always play at notification volume.
const { withMainApplication } = require('expo/config-plugins');

const METHOD = `
  private fun createIncomingCallChannel() {
    if (android.os.Build.VERSION.SDK_INT < 26) return
    val manager = getSystemService(android.app.NotificationManager::class.java)
    // A channel's sound cannot be changed once created, so the earlier one is removed.
    manager.deleteNotificationChannel("calls")
    val channel = android.app.NotificationChannel("incoming_calls", "Incoming calls", android.app.NotificationManager.IMPORTANCE_HIGH)
    channel.setSound(
      android.provider.Settings.System.DEFAULT_RINGTONE_URI,
      android.media.AudioAttributes.Builder()
        .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
        .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
    )
    channel.enableVibration(true)
    channel.vibrationPattern = longArrayOf(0, 800, 800, 800)
    channel.lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
    manager.createNotificationChannel(channel)
  }
`;

module.exports = (config) => withMainApplication(config, (c) => {
  const src = c.modResults.contents;
  if (src.includes('createIncomingCallChannel')) return c;
  const onCreate = /super\.onCreate\(\)/;
  const onCreateMethod = /\n  override fun onCreate\(\)/;
  if (!onCreate.test(src) || !onCreateMethod.test(src)) {
    throw new Error('withCallChannel: MainApplication.kt is not in the expected shape.');
  }
  c.modResults.contents = src
    .replace(onCreate, (m) => `${m}\n    createIncomingCallChannel()`)
    .replace(onCreateMethod, (m) => `${METHOD}${m}`);
  return c;
});
