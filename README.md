# BDonk (Biancadonk)

An offline, single-screen adaptive mental math trainer built with Expo, React Native, and TypeScript. Runs as a cross-platform **iPhone / iPad / Desktop PWA** and a native **Android** app (`com.personal.biancadonk`).

**Play live:** [https://ajbianchi.com/biancadonk/](https://ajbianchi.com/biancadonk/)

<p align="center"><img src="docs/demo.webp" alt="BDonk adaptive mental math trainer demo" width="320" /></p>

## Highlights

- **Zero-lobby endless flow:** Opens straight into the next question with a fixed 4-column calculator keypad (explicit `✓` Submit by default with optional Auto-Advance Integers & Left-Handed Keypad toggles, wide `0`, long-press `⌫` to clear, physical keyboard support on desktop, and a high-contrast disabled rail).
- **Adaptive engine & anti-tilt pacing:** 46 daily-life and competitive mental math skills with symmetric carry-banded multiplication, 80% Tier unlock gates, rolling diversity filter (3-Q tag cooldown, max 2 consecutive same family, 40-prompt dedup), dual-regime BLITZ overdrive, PRD Golden Cards, and expanding spaced-repetition retests.
- **Lo-Fi Rhodes Shepard-Tone Audio:** 15 gain-matched 48 kHz Lo-Fi Rhodes `C4-B4` Shepard Loop sounds with `±1.2%` organic pitch variation, played via Web Audio API in the PWA and a custom local Android `SoundPool` Expo module (`modules/biancadonk-sound`, `USAGE_GAME`, mixes cleanly with music).
- **Offline Persistence & Museum Vault:** Offline-first storage (`localStorage` + service worker on web; WAL-mode SQLite `biancadonk.db` with idempotent `txn_ledger` on Android), integer basis-point multiplier math, sublinear capsule curve, and 40 luminance-normalized pre-1931 US Public Domain Wikimedia Commons collectibles.

## Add to Home Screen (iPhone & iPad)

1. Open **[https://ajbianchi.com/biancadonk/](https://ajbianchi.com/biancadonk/)** in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Launch **BDonk** from your Home Screen for full-screen offline play.

## Local Development & Verification

```bash
npm install
npm run typecheck
npm test
npm run web
```

### Audio & Versioning Scripts

- **Regenerate 48 kHz Lo-Fi Rhodes Shepard WAVs:** `python scripts/gen_audio.py`
- **Bump Android `versionCode` and `versionName`:** `python scripts/bump_version.py`

### Web Export & Android Release Build (`arm64-v8a`)

```powershell
# Export static PWA bundle (dist/)
npm run export:web

# Build arm64-v8a Android release APK
cd android
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
```

Output: `android/app/build/outputs/apk/release/app-release.apk`. Signing keystores are gitignored; `plugins/withBiancadonkAndroid.js` wires `signingConfigs.personal` when present and falls back to debug signing otherwise.
