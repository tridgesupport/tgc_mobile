// Google Play: drop what the libraries add but the apps never use.
// Agora declares a screen-sharing service (media projection); the apps only make audio calls.
const { withAndroidManifest } = require('expo/config-plugins');

const SCREEN_SHARE = 'io.agora.rtc2.extensions.MediaProjectionMgr$LocalScreenSharingService';

module.exports = (config) => withAndroidManifest(config, (c) => {
  const manifest = c.modResults.manifest;
  manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
  const application = manifest.application[0];
  application.service = (application.service || []).filter((s) => s.$['android:name'] !== SCREEN_SHARE);
  application.service.push({ $: { 'android:name': SCREEN_SHARE, 'tools:node': 'remove' } });
  return c;
});
