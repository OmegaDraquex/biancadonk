# BDonk (Biancadonk)

Personal, offline, single-screen adaptive mental math trainer for Android (`com.personal.biancadonk`).

<p align="center"><img src="docs/demo.webp" alt="BDonk adaptive mental math trainer demo" width="320" /></p>

## Highlights
- **Zero-lobby endless flow:** Opens straight into the next question with a fixed 4-column calculator keypad (explicit `✓` Submit by default with optional Auto-Advance Integers & Left-Handed Keypad toggles, wide `0`, long-press `⌫` to clear, and high-contrast disabled rail).
- **Adaptive engine & anti-tilt pacing:** 46 daily-life & competitive skills with symmetric carry-banded multiplication, 80% Tier unlock gates, rolling diversity filter (3-Q tag cooldown, max 2 consecutive same family, 40-prompt dedup), dual-regime BLITZ overdrive, PRD Golden Cards, and expanding spaced-repetition retests.
- **Native Android `SoundPool` audio:** Custom local Expo module (`modules/biancadonk-sound`) playing 15 gain-matched 48 kHz **Lo-Fi Rhodes `C4–B4` Shepard Loop** WAVs with `±1.2%` organic variation (`USAGE_GAME`, mixes cleanly with music, works in Normal / Vibrate / Silent ringer modes).
- **Offline SQLite persistence & Museum Vault:** WAL-mode `biancadonk.db` with idempotent `txn_ledger`, integer basis-point multiplier math, sublinear capsule curve, transient pull reveals, and 40 luminance-normalized pre-1931 US Public Domain Wikimedia Commons collectibles (`spread 1.30x`, `620 KB`).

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

## Web / PWA Hosting (iPhone, Android & Desktop)
BDonk ships a full client-side PWA (`localStorage` persistence, Web Audio API Lo-Fi Rhodes Shepard Loop, physical keyboard support on desktop, and safe offline service worker):

- **GitHub Pages (automatic via `.github/workflows/deploy-pages.yml`):**
  1. Make this repo public on GitHub (**Settings → General → Danger Zone → Change repository visibility**).
  2. Enable **Settings → Pages → Source: GitHub Actions**.
  3. Every push to `main` deploys automatically to `https://omegadraquex.github.io/biancadonk/`.
  4. On iPhone Safari, open the URL → **Share → Add to Home Screen** for full-screen standalone play.

- **Personal Portfolio Subpath (e.g. `yoursite.com/bdonk`):**
  ```powershell
  $env:EXPO_BASE_URL = "/bdonk"
  npm run export:web
  ```
  Copy the contents of `dist/` into your portfolio's `/bdonk/` directory (or export at root with `npm run export:web`).

## Keystore & In-Place Updates
The personal signing keystore is **gitignored** for security:
- Restore from backup into `keystores/biancadonk-personal.keystore` (SHA-256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`).
- `plugins/withBiancadonkAndroid.js` automatically wires `signingConfigs.personal` and CMake `3.31.6` on `expo prebuild --clean` (falling back to debug signing when the keystore is absent).
