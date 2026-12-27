const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Keeps android/app/build.gradle reproducible after `expo prebuild --clean`:
 *  1. Pins CMake 3.31.6 (avoids Windows Ninja MAX_PATH issues).
 *  2. Wires signingConfigs.personal -> ../../keystores/biancadonk-personal.keystore
 *     so release APKs update in place over existing installs, falling back to
 *     signingConfigs.debug when the keystore is absent on a fresh clone.
 */
module.exports = function withBiancadonkAndroid(config) {
  return withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents;

    if (!contents.includes('version "3.31.6"')) {
      contents = contents.replace(
        /compileSdk rootProject\.ext\.compileSdkVersion/,
        `compileSdk rootProject.ext.compileSdkVersion\n\n    externalNativeBuild {\n        cmake {\n            version "3.31.6"\n        }\n    }`
      );
    }

    if (!contents.includes('signingConfigs.personal') && !contents.includes('personal {')) {
      contents = contents.replace(
        /signingConfigs\s*\{/,
        `signingConfigs {\n        personal {\n            storeFile file('../../keystores/biancadonk-personal.keystore')\n            storePassword 'android'\n            keyAlias 'androiddebugkey'\n            keyPassword 'android'\n        }`
      );
      contents = contents.replace(
        /(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
        `$1def personalKeystore = file('../../keystores/biancadonk-personal.keystore')\n            signingConfig personalKeystore.exists() ? signingConfigs.personal : signingConfigs.debug`
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });
};
