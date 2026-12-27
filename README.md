# BDonk (Biancadonk)

Personal, offline, single-screen adaptive mental math trainer for Android (`com.personal.biancadonk`).

## Highlights
- **Zero-lobby endless flow:** Opens straight into the next question with a fixed zero-shift 4×4 calculator keypad (`onPressIn` auto-advance for integers, Submit rail for decimals/negatives).
- **Adaptive engine & anti-tilt pacing:** 46 daily-life & competitive skills with dynamic per-skill target times, dual-regime BLITZ overdrive, PRD Golden Cards, and expanding spaced-repetition retests.
- **Native Android `SoundPool` audio:** Custom local Expo module (`modules/biancadonk-sound`) playing 15 gain-matched 48 kHz **Lo-Fi Rhodes `C4–B4` Shepard Loop** WAVs with `±1.2%` organic variation (`USAGE_GAME`, mixes cleanly with music, works in Normal / Vibrate / Silent ringer modes).
- **Offline SQLite persistence:** WAL-mode `biancadonk.db` with idempotent `txn_ledger`, integer basis-point multiplier math, and 40 locally bundled pre-1931 US Public Domain Wikimedia Commons collectibles.

## Development & Verification
```powershell
npm install
npx tsc --noEmit
npx vitest run
```

## Audio & Versioning Scripts
- **Regenerate 48 kHz Lo-Fi Rhodes Shepard WAVs:**
  ```powershell
  python scripts/gen_audio.py
  ```
- **Bump Android `versionCode` and `versionName`** (updates both `app.json` and `android/app/build.gradle`):
  ```powershell
  python scripts/bump_version.py
  ```

## Release APK Build (arm64-v8a)
```powershell
$env:JAVA_HOME = "$env:LOCALAPPDATA\Android\jdk-17\jdk-17.0.21.1+2"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
```
Output: `android/app/build/outputs/apk/release/app-release.apk`.

## Keystore & In-Place Updates
The personal signing keystore is **gitignored** for security:
- Restore from backup into `keystores/biancadonk-personal.keystore` (SHA-256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`).
- `plugins/withBiancadonkAndroid.js` automatically wires `signingConfigs.personal` and CMake `3.31.6` on `expo prebuild --clean` (falling back to debug signing when the keystore is absent).
