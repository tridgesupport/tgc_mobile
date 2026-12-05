// Signs release builds with the Play upload key instead of the debug key prebuild puts there.
// The key's path and passwords come from Gradle properties (~/.gradle/gradle.properties), never the repo:
//   <PREFIX>_STORE_FILE, <PREFIX>_STORE_PASSWORD, <PREFIX>_KEY_ALIAS, <PREFIX>_KEY_PASSWORD
// A release build without them fails instead of quietly shipping a debug-signed bundle.
// Options: { prefix } (default TGC_SHOP_UPLOAD), so apps/store can use its own key.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// withReleaseSigning';

module.exports = (config, options = {}) => withAppBuildGradle(config, (c) => {
  const prefix = options.prefix || 'TGC_SHOP_UPLOAD';
  let src = c.modResults.contents;
  if (src.includes(MARKER)) return c;

  const releaseConfig = `
        release { ${MARKER}
            if (project.hasProperty('${prefix}_STORE_FILE')) {
                storeFile file(project.property('${prefix}_STORE_FILE'))
                storePassword project.property('${prefix}_STORE_PASSWORD')
                keyAlias project.property('${prefix}_KEY_ALIAS')
                keyPassword project.property('${prefix}_KEY_PASSWORD')
            }
        }`;

  const signingConfigs = /signingConfigs\s*\{/;
  if (!signingConfigs.test(src)) throw new Error('withReleaseSigning: signingConfigs block not found in app/build.gradle');
  src = src.replace(signingConfigs, (m) => m + releaseConfig);

  // Point the release buildType (the debug one keeps the debug key) at the upload key.
  const releaseType = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!releaseType.test(src)) throw new Error('withReleaseSigning: release signingConfig not found in app/build.gradle');
  src = src.replace(releaseType, '$1signingConfig signingConfigs.release');

  src += `
${MARKER}: refuse to build a release bundle or APK without the upload key.
gradle.taskGraph.whenReady { graph ->
    def releaseTask = graph.allTasks.any { it.project == project && it.name =~ /^(bundle|assemble|package)Release$/ }
    if (releaseTask && !project.hasProperty('${prefix}_STORE_FILE')) {
        throw new GradleException("Release signing: set ${prefix}_STORE_FILE, ${prefix}_STORE_PASSWORD, ${prefix}_KEY_ALIAS and ${prefix}_KEY_PASSWORD in ~/.gradle/gradle.properties")
    }
}
`;
  c.modResults.contents = src;
  return c;
});
