# Biancadonk — Complete Design & Engineering Specification

**App Name:** Biancadonk  
**Package ID:** `com.personal.biancadonk`  
**Platform:** Android (React Native + Expo, TypeScript `strict: true`)  
**Distribution:** Expo Go (dev loop) + EAS Cloud Build (`preview` APK for standalone offline install)  
**Privacy & Monetization:** 100% offline, zero accounts, zero ads, zero telemetry, zero in-app purchases  
**Document Version:** 2.0 (Post-Critique / Ready for Build Approval)

> **Key v2.0 Refinements**
> - **Logic fixes:** Tiered adaptive frontier (unseen tags never crowd the 65% weak bucket), Optiver `0` unanswered-at-timeout scoring, terminating denominators + rational input + per-card repeating-decimal `tolerance`, motor-latency-normalized FSRS auto-rating, hidden L2R digit count by default (+ optional slots toggle), `onDone`-driven TTS pause timer + Slide-to-Unlock pocket touch-shield, normalized `2–12` commutative fact grid (66 unique facts), and Estimathon Hit Rate + Geometric Mean Tightness (dropping synthetic `missPenalty`).
> - **FSRS upgrade:** Switched from hand-rolled FSRS-4.5 to **`ts-fsrs`** targeting **FSRS-7** (34 params, split short/long-term stability) when available in the installed stable release, falling back cleanly to **FSRS-6** (21 params, same-day review stability & native intraday learning steps).
> - **v1 scope trims:** Replaced static 30-item Fermi trivia with **8–10 infinite-replay parametric Napkin Math templates**, simplified Stage 1 lessons into crisp **Strategy Reference Cards** (identity + 2 static worked examples + untimed practice), and deferred `expo-notifications` to post-v1.
> - **Architecture polish:** Wrapped attempt writes in `db.withTransactionSync(...)`, scoped `explainProblem()` cleanly (pattern-matched for strategy drills, L2R fallback for arbitrary misses), and added `sessions.score_unit` to prevent cross-mode metric mixing.

---

## 1. Executive Overview & Pedagogical Principles

**Biancadonk** is a personal, pedagogy-first mental math trainer for Android engineered from the ground up around empirical cognitive psychology, adult numeracy research (2026), and quantitative trading / real-world calculation demands.

Unlike commercial "brain training" apps that wrap shallow multiple-choice puzzles in punitive streaks and vanity scores, Biancadonk unifies the highest-return mechanics from minimalist speed trainers (Zetamac, Zetamax), left-to-right strategy tutors (Mental Math Pro, MathTrainer.ai), applied workplace estimation tools (Fermi: Daily Mental Math, napkin-math), and spaced-repetition anchor caches (Anki + FSRS) inside one cohesive offline Android app.

### 1.1 Empirical Pillars

| Principle | Research Basis | How Biancadonk Implements It |
|---|---|---|
| **Near Transfer Over "Brain Training"** | Working-memory meta-analyses show far transfer collapses to zero (`g ≈ 0.05` / `−0.008`), while task-specific practice yields strong near transfer (`g ≈ 0.57–0.88`). | Every drill practices real arithmetic, percentages, estimation, or spoken calculation—never abstract pattern-matching mini-games. |
| **Three-Stage Progression** | Novices benefit from explicit worked examples before speed work; acute timing pressure early impairs recall. | Stage 1 (Untimed Strategy Acquisition) → Stage 2 (Direct-Entry Automaticity with ≥90% accuracy gate) → Stage 3 (Timed Sprints, Estimation & Verbal Transfer). |
| **Expertise Reversal Effect** | Step-by-step scaffolding helps learners initially but adds redundant cognitive load once procedures become automatic. | **Stage-aware coaching:** Inline "Cleaner Method" cards appear on misses during *untimed* practice, but disappear completely during *timed* sprints/benchmarks (collected into Post-Session Review instead). |
| **Direct Retrieval (No Guessing)** | Multiple-choice enables elimination and last-digit parity checks instead of full mental computation. | Custom touch-down numeric keypad across all modes: Auto-Advance, strict Left-to-Right prefix-locked input (hidden length by default), and Submit (+ Skip). |
| **Self-Determination Theory (SDT)** | Intrinsic motivation requires **autonomy**, **competence**, and optional **relatedness**. Extractive gamification backfires. | Informational competence feedback (latency medians, first-try clean accuracy, 2–12 commutative heatmap, personal bests), user-overridable gates, and zero-guilt grace-day cadence. |
| **Left-to-Right Over Brittle Tricks** | Right-to-left algorithms (e.g., Trachtenberg) overload working memory; memorized narrow Vedic rules cause condition overload under pressure. | Universal algebraic left-to-right decomposition, rounding/compensation, halving/doubling, and anchor fractions come first; special cases are taught strictly as algebraic shortcuts. |

### 1.2 Explicit Anti-Patterns Excluded

- **No** multiple-choice arithmetic drills.
- **No** punitive zero-grace streak resets, paid "Streak Shields," XP boosters, or manipulative push notifications.
- **No** opaque vanity scores ("Brain Age," synthetic "IQ," or composite scores inflated by time spent).
- **No** global competitive leaderboards.
- **No** mystical/branded black-box shortcut mythology without algebraic explanation.
- **No** ads, cloud accounts, login walls, third-party analytics, or cross-app tracking SDKs.

---

## 2. Platform, Tech Stack & Expo Go Constraints

Every v1 dependency is strictly **Expo Go–compatible** so development runs immediately over Wi-Fi/USB without native JDK/Gradle setup, while packaging cleanly into a standalone offline Android APK via **EAS Cloud Build**.

| Layer | Technology | Role & Rationale |
|---|---|---|
| **Runtime & Routing** | **Expo (Managed Workflow, TS `strict: true`) + `expo-router`** | Native Android touch handling, file-based navigation, clean modal stack for distraction-free drills. |
| **Local Database** | **`expo-sqlite`** (modern synchronous API) | 100% offline, ACID-safe relational storage with `withTransactionSync(...)` for atomic stat updates. |
| **Spaced Repetition** | **`ts-fsrs`** (pure JS/TS, zero native deps) | Targets **FSRS-7** (34 params, split short/long-term stability) if exposed in the installed stable release; falls back cleanly to **FSRS-6** (21 params, same-day review stability & native intraday learning steps). 100% Expo Go & Vitest safe. |
| **Client State** | **`zustand`** | Lightweight reactive store for active drill sessions, timer state, and persisted user settings. |
| **Verbal Audio** | **`expo-speech`** + **`expo-keep-awake`** | Native Android TTS with `onDone`-driven think timers for Interactive Audio-Only and Hands-Free Paced Runner modes; paired with an OLED-matte Slide-to-Unlock pocket touch-shield. |
| **Tactile Feedback** | **`expo-haptics`** | Ultra-crisp touch-down (`onPressIn`) haptic ticks on keypad entry (silent by default; optional audio click toggle). |
| **Data Export** | **`expo-file-system`** + **`expo-sharing`** | Full offline JSON/CSV history export via Android share sheet. |
| **Data Visualization** | **`react-native-svg`** | Exact control over the **2–12 Fact Grid (66 commutative cells)** and 7d/30d SVG latency/accuracy sparklines with zero heavy chart bloat. |
| **Icons** | **`lucide-react-native`** | Clean, minimalist iconography consistent with Dark Obsidian aesthetic. |
| **Testing** | **`vitest`** | Sub-second Node unit tests across `src/engine/` completely decoupled from React Native runtime. |

> *Note on notifications:* `expo-notifications` is intentionally excluded from v1 (deferred to post-v1; see Section 11.2) to avoid Android permission/channel boilerplate and Expo Go quirks for a toggle that defaults to OFF.

### 2.1 Android Build & Delivery Paths

1. **Primary (Recommended):** Develop and test immediately via **Expo Go** (`npx expo start`), and build standalone offline Android APKs via **EAS Cloud Build** (`eas build -p android --profile preview`) with zero local JDK/Gradle setup.
2. **Optional Local Fallback:** Install **JDK 17** (Eclipse Temurin 17), set `JAVA_HOME` and `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk`, and run `npx expo run:android`. The codebase is identical for both paths.

---

## 3. System Architecture & Repository Layout

### 3.1 Architecture Diagram

```mermaid
flowchart TD
    subgraph UI["Expo Router UI Layer (src/app, src/components, src/theme)"]
        DIAG["diagnostic.tsx\nOptional 90s Placement Test"]
        T_TRAIN["(tabs)/index.tsx — Train\nAdaptive, Zetamac, Optiver, Custom, FSRS Due"]
        T_LEARN["(tabs)/learn.tsx — Learn\n14 Strategy Reference Cards (Stage 1)"]
        T_TRANS["(tabs)/transfer.tsx — Transfer\nDaily 7, Parametric Napkin, Estimathon, Verbal"]
        T_STATS["(tabs)/stats.tsx — Stats\n2–12 Fact Grid (66), Trends, PBs, Weak Tags"]
        DRILL["drill.tsx\nDistraction-Free Engine Modal"]
        LESSON["lesson/[id].tsx\nStrategy Reference Card + Untimed Practice"]
        FSRS_UI["fsrs-review.tsx\nMotor-Normalized Anchor Cache (ts-fsrs)"]
        HF["verbal-handsfree.tsx\nonDone Paced Runner + Pocket Touch-Shield"]
        SET["settings.tsx\nThemes, Keypad, L2R Slots, Decks, Export"]
    end

    subgraph STORE["State Layer (src/store)"]
        Z_SET["useSettingsStore"]
        Z_SESS["useSessionStore"]
    end

    subgraph ENGINE["Pure TypeScript Pedagogy Engine (src/engine — Zero RN Imports, Vitest-Tested)"]
        TYPES["types.ts"]
        GEN["generator.ts\n+ Skill Tagger & Tiered Presets"]
        STRAT["strategies.ts\n14 Reference Cards + explainProblem()"]
        ADAPT["adaptive.ts\nTiered Frontier Sampler + 90% Gate"]
        KEY["keypadLogic.ts\nAuto-Advance / Hidden-Length L2R / Submit"]
        FSRS["fsrs.ts + anchorDecks.ts\nts-fsrs (FSRS-7/6) + Motor-Latency Norm"]
        EST["estimation.ts\nDaily 7, Parametric Napkin, Estimathon CI"]
        VERB["verbal.ts\nSpeech Formatter & onDone Runner FSM"]
        DIAG_E["diagnostic.ts\nPlacement Scorer & Seeder"]
    end

    subgraph DATA["Local Persistence (src/db — expo-sqlite)"]
        DB_INIT["database.ts\nSchema + Migrations + Deck Seeding"]
        REPO["repositories.ts\nwithTransactionSync Atomic Queries"]
        EXP["exporter.ts\nJSON / CSV Share Export"]
        SQLITE[("biancadonk.db")]
    end

    DIAG --> DIAG_E
    T_TRAIN --> DRILL
    T_LEARN --> LESSON
    LESSON --> DRILL
    T_TRANS --> DRILL
    T_TRANS --> HF
    T_TRAIN --> FSRS_UI
    T_STATS --> REPO
    SET --> Z_SET
    SET --> EXP

    DRILL --> Z_SESS
    DRILL --> KEY
    DRILL --> GEN
    DRILL --> STRAT
    DRILL --> EST
    DRILL --> VERB
    DRILL --> REPO
    FSRS_UI --> FSRS
    FSRS_UI --> REPO
    HF --> VERB
    GEN --> ADAPT
    ADAPT --> REPO
    DIAG_E --> REPO

    DB_INIT --> SQLITE
    REPO --> SQLITE
    EXP --> SQLITE
```

### 3.2 Directory & File Layout

```text
C:\Users\MonsterPC\mathapp\
├── app.json                        # Expo config (package: com.personal.biancadonk)
├── eas.json                        # EAS Build profiles (preview APK)
├── package.json
├── tsconfig.json                   # strict: true, @/* -> src/*
├── vitest.config.ts                # Unit tests strictly targeting src/engine/**/*.test.ts
├── designspec.md                   # This specification
└── src/
    ├── engine/                     # 100% pure TypeScript (zero React/Expo imports)
    │   ├── types.ts                # Shared domain interfaces, SkillTag, tiers, presets
    │   ├── generator.ts            # Problem generator, presets, terminating/rational frac_dec
    │   ├── strategies.ts           # 14 reference cards + scoped explainProblem()
    │   ├── adaptive.ts             # Tiered frontier sampler, 90% gate, 66-fact banding
    │   ├── keypadLogic.ts          # Auto-Advance, hidden-length L2R (+ optional slots), Submit+Skip
    │   ├── fsrs.ts                 # ts-fsrs wrapper (FSRS-7/6) + motor-latency normalization
    │   ├── anchorDecks.ts          # 4 finite lookup decks (~99 cards, per-card tolerance)
    │   ├── estimation.ts           # Daily 7, Parametric Napkin (8–10 templates), Estimathon CI
    │   ├── verbal.ts               # Spoken-English formatter + onDone Runner FSM
    │   ├── diagnostic.ts           # 90-second placement test generator & profile seeder
    │   └── __tests__/              # Vitest suites for every engine module
    ├── db/
    │   ├── schema.ts               # Complete SQLite DDL, CHECK constraints & indexes
    │   ├── database.ts             # DB connection, idempotent migrations, deck seeding
    │   ├── repositories.ts         # Atomic withTransactionSync write/read queries
    │   └── exporter.ts             # JSON & CSV serialization + share sheet trigger
    ├── store/
    │   ├── settingsStore.ts        # Theme, keypad layout, L2R slots toggle, haptics, TTS, grace days
    │   └── sessionStore.ts         # Transient active drill state & timing refs
    ├── theme/
    │   └── tokens.ts               # Dark Obsidian (default), Light, Monochrome palettes
    ├── components/
    │   ├── NumericKeypad.tsx       # Touch-down custom keypad (7-8-9 / 1-2-3, contextual keys)
    │   ├── StimulusDisplay.tsx     # Problem text, hidden-length L2R cursor / optional slots, audio pulse
    │   ├── WorkedStepCard.tsx      # Step-by-step algebraic decomposition renderer
    │   ├── MasteryHeatmap.tsx      # Interactive 2–12 Fact Grid SVG (66 commutative facts)
    │   ├── TrendCharts.tsx         # SVG per-operation latency & clean-accuracy (partitioned by mode/unit)
    │   ├── CadenceRing.tsx         # Zero-guilt weekly ring + grace-day indicator
    │   ├── CustomDrillSheet.tsx    # Bottom-sheet builder for custom Stage 2 drills
    │   └── SessionReview.tsx       # Post-session telemetry + Cleaner Method list
    └── app/
        ├── _layout.tsx             # Root stack, DB bootstrap, theme provider
        ├── diagnostic.tsx          # Optional, skippable 90s placement test modal
        ├── drill.tsx               # Unified distraction-free drill engine modal
        ├── fsrs-review.tsx         # Anchor fact cache direct-entry review modal
        ├── verbal-handsfree.tsx    # onDone paced audio runner + Slide-to-Unlock pocket shield
        ├── settings.tsx            # Preferences, L2R slots toggle, decks, JSON/CSV export
        ├── lesson/
        │   └── [id].tsx            # Stage 1 Strategy Reference Card + 1-tap untimed practice
        └── (tabs)/
            ├── _layout.tsx         # 4-tab bar: Train, Learn, Transfer, Stats
            ├── index.tsx           # Train hub (Stage 2 + daily launchpad)
            ├── learn.tsx           # Learn hub (Stage 1: 14 Strategy Reference Cards)
            ├── transfer.tsx        # Transfer hub (Stage 3: Daily 7, Napkin, Estimathon, Verbal)
            └── stats.tsx           # Stats hub (Competence dashboard)
```

---

## 4. First-Launch 90-Second Placement Diagnostic

On first launch (only when `app_state['onboarding_completed']` is unset), Biancadonk offers a clean, single-card welcome offering two equal actions:

- **Start 90-Second Diagnostic** (primary)
- **Skip Straight to Train** (secondary, zero friction, zero nag)

### 4.1 Diagnostic Design (`src/engine/diagnostic.ts`)
- **Format:** 90 seconds, Auto-Advance keypad (Submit for percentage/fraction item if reached), silent timer, zero interruption on misses.
- **Progressive Item Ladder (20–24 capped items across 5 strata):**
  1. Warm-up core facts & 2-digit `+`/`−` (e.g., `7 × 8`, `48 + 27`, `83 − 39`)
  2. Multi-digit left-to-right `+`/`−` & `2×1` multiplication (e.g., `368 + 245`, `47 × 6`)
  3. Friendly factors & division (e.g., `16 × 25`, `156 ÷ 12`, `9 × 46`)
  4. Quant step-up: `2×2` multiplication, decimals, anchor percentages (e.g., `24 × 35`, `1.25 × 16`, `17% of 200`)
  5. Ceiling probe: `3×2` multiplication, `6÷2` clean division, terminating fraction-decimal conversion (e.g., `142 × 25`, `3/8 + 0.625`)
- **Seeding Output:**
  - Writes each answered item atomically (`withTransactionSync`) to `attempts` (mode `'diagnostic'`), `skill_stats`, and `fact_matrix` (normalized commutative pairs).
  - Computes a **Diagnostic Snapshot** (strictly informational): median latency, first-try clean %, and **Top 3 Recommended Stage 1 Strategies** mapped directly from missed or slowest tags.
  - Never locks any Stage 1/2/3 feature regardless of score.

---

## 5. Stage 1 — Untimed Strategy Acquisition & Stage-Aware Coaching

### 5.1 Complete 14-Strategy Curriculum (`src/engine/strategies.ts`)

Every strategy is presented as a crisp, high-density **Strategy Reference Card**: algebraic identity ("Why It Works") + 2 clear static worked examples + 1-tap `Practice Untimed`.

| # | Module | ID | Strategy Title | Core Algebraic Mechanism & Example | Ceiling Scope |
|---|---|---|---|---|---|
| 1 | Add & Sub | `add_l2r` | Left-to-Right Place Value | Add hundreds → tens → ones to secure magnitude first: `368 + 245 → 568 → 608 → 613`. | Up to 4-digit |
| 2 | Add & Sub | `add_round_comp` | Rounding & Compensation | Shift to nearest ten/hundred and compensate: `48 + 27 → 50 + 25 = 75`; `396 + 178 → 400 + 174 = 574`. | 2–4 digit |
| 3 | Add & Sub | `sub_complement` | Counting Up & Complementing | Turn subtraction into forward jumps: `83 − 39 → 83 − 40 + 1 = 44`; `1000 − 638 → 362`. | 2–4 digit & negatives |
| 4 | Mult Core | `mul_l2r_2x1` | Left-to-Right 2×1 & 3×1 | Distribute from the leading digit: `47 × 6 = (40 × 6) + (7 × 6) = 240 + 42 = 282`. | 2×1 & 3×1 |
| 5 | Mult Core | `mul_halve_double` | Halving & Doubling | Preserve product while clearing 5s/decimals: `16 × 35 → 8 × 70 = 560`; `1.5 × 24 → 3 × 12 = 36`. | Integers & decimals |
| 6 | Mult Core | `mul_round_adjust` | Rounding & Adjusting | Multiply clean anchor then adjust: `29 × 6 = (30 × 6) − 6 = 174`; `98 × 7 = 700 − 14 = 686`. | Near 10/100 |
| 7 | Mult Core | `mul_friendly_5_25` | Friendly Factors (`×5, ×25, ×125`) | Rewrite as powers of 10 divided by powers of 2: `×25 = ÷4 × 100`; `×125 = ÷8 × 1000`. | Integers & decimals |
| 8 | Mult Core | `mul_near_10_11` | Near-10 & 11 (`×9, ×11, ×99`) | Algebraic identities: `×11 = ×10 + n`; `×9 = ×10 − n`; `×99 = ×100 − n`. | 2–3 digit |
| 9 | Multi-Digit | `mul_dist_2x2` | Distributive 2×2 Multiplication | Anchor + residual split (or difference of squares): `24 × 37 = 24×30 + 24×7 = 720 + 168 = 888`. | 2×2 |
| 10 | Multi-Digit | `mul_l2r_3x2` | **3×2 Left-to-Right Decomposition** | Break the 2-digit factor into tens/ones or friendly base: `243 × 32 = 243×30 + 243×2 = 7290 + 486 = 7776`. | **Quant ceiling (3×2)** |
| 11 | Multi-Digit | `sq_anchors` | Squaring Near Anchors & Ending in 5 | `(n−a)(n+a) + a²` identity: `24² = (20×28)+16 = 576`; `n5² = n(n+1)‖25`. | `11²–99²` |
| 12 | Multi-Digit | `div_chunking` | **Chunking Division (up to 6÷2)** | Subtract clean multiples of the divisor left-to-right: `468 ÷ 6 → 420/6 (70) + 48/6 (8) = 78`; `14,352 ÷ 24 → 12,000 (500) + 2,400 (100) − 48 (−2) = 598`. | **Quant ceiling (6÷2)** |
| 13 | Applied | `pct_anchor_split` | Anchor Percentage Decomposition | Combine `10%`, `5%`, `1%`, `25%`, `1/3`: `17% of 240 = 24 + 12 + 4.8 = 40.8`. | Exact & banded |
| 14 | Applied | `biz_margin_r72` | Margin, Stacked Discounts & Rule of 72 | `Margin = Profit / Price` vs `Markup = Profit / Cost`; `−20% then −10% = −28%`; Doubling time `≈ 72 / r%`. | Workplace & finance |

### 5.2 Strategy Reference Card Anatomy (`src/app/lesson/[id].tsx`)

Clean, fast, low-ceremony layout (no bespoke multi-step tap state machine):
1. **Why It Works:** 2–3 concise sentences stating the algebraic identity (never rote mysticism).
2. **2 Static Worked Examples:** Rendered immediately via `WorkedStepCard` showing exact intermediate equalities (`48 + 27 → (48 + 2) + (27 − 2) → 50 + 25 = 75`).
3. **Practice Untimed CTA:** Single primary button launching `drill.tsx` in `mode: 'strategy'`, `isTimed: false` with 8–10 **pattern-matched problems** generated specifically for that strategy.
4. **Mastery Badge:** Automatically transitions `New` → `Practicing` → `Timed Ready (≥90% / 15)` from `skill_stats`.

### 5.3 Scoped `explainProblem(problem)` Strategy

To avoid over-engineering fragile heuristic branches while keeping coaching crisp:
- **In Untimed Strategy Drills (`mode === 'strategy'`):** Problems are generated directly from the target strategy's clean algebraic pattern (so the worked steps attached at generation time are **guaranteed** crisp and accurate).
- **In Post-Session Review (Arbitrary Random Problems):** `explainProblem(problem)` checks only the highest-leverage exact identities (`×5/×25/×125`, `×9/×11/×99`, even × ending-in-5 halving/doubling, `n5²` / equal-operand squares, `±3` rounding for `+`/`−`, anchor `%` splits, margin/markup formulas) and **falls back cleanly to standard left-to-right decomposition** (place-value partial sums/products or chunking division) for everything else.

**Invariant (Unit-Tested):** Every generated `WorkedSolution.steps[]` converges mathematically to `problem.expectedAnswer` (within `tolerance ?? 1e-6`).

### 5.4 Stage-Aware Coaching Rule

| Drill Context | On Miss | On Slow (`> 2×` Personal Median) |
|---|---|---|
| **Untimed** (Strategy Practice, Untimed Adaptive, Untimed Custom) | Displays inline **Cleaner Method** card immediately with a single `Next` button. | Logged silently; shown in Post-Session Review. |
| **Timed** (Zetamac 120s, Optiver 80-in-8, Timed Adaptive, Timed Custom, Sprints) | **Zero interruption.** Flow never pauses. | **Zero interruption.** Flagged for Post-Session Review. |
| **Post-Session Review** (All Modes) | Every missed problem appears with an expandable **Cleaner Method** breakdown + 1-tap `Practice This Strategy` shortcut. | Slow problems grouped under "Worth Sharpening" with cleaner decomposition hints. |

---

## 6. Stage 2 — Quant/Competition Ceiling, Input State Machine & Adaptivity

### 6.1 Arithmetic Ceiling & Built-In Presets

Biancadonk spans foundational adult fluency all the way to **quant / competition ceiling**:
- **Integers:** `2..12 × 2..12` commutative core facts (66 unique unordered pairs), 2–4 digit `+`/`−`, `2×1`, `3×1`, `2×2`, **`3×2` multiplication**, clean **`6÷2` division** (exact integer quotients up to `999,999 ÷ 99`).
- **Decimals:** 1–2 decimal place `+`, `−`, `×`, `÷` (exact floating-point sanitized via integer scaling to avoid `0.30000000000000004` drift).
- **Negatives:** Signed integer and decimal arithmetic.
- **Percentages & Squares:** `1%–99%` of clean/messy bases; `11²–99²`.
- **Mixed Fraction-Decimal (`frac_dec`):**
  - **Decimal-entry problems** are strictly restricted to **terminating denominators `{2, 4, 5, 8, 10, 16, 20, 25}`** (e.g., `3/8 + 0.625 = 1`, `1.25 × 16 = 20`, `7/8 of 64 = 56`, `3/4 ÷ 0.25 = 3`) so exact numeric comparison (`1e-6`) never traps the user on rounding ambiguity.
  - **Repeating-denominator problems** (e.g., `1/3`, `5/6`, `1/7`, `1/9`, `1/12`) display the contextual `/` key and **accept exact rational fraction entry** (`a/b`, reduced or unreduced equal to `expectedAnswer` within `1e-9`). Decimal rounding tolerance (`tolerance`) is reserved strictly for explicit percent/decimal anchor FSRS cards (e.g., `1/7 ≈ 14.3%` with `±0.05` percentage points).

#### Built-In Session Presets

| Preset ID | Name | Config Summary | Input Mode | Scoring (`score_unit`) & Benchmarks |
|---|---|---|---|---|
| `adaptive` | **Adaptive Session** | 20 problems (or 3 min): **65% weak/stale (seen only)** · **25% tiered frontier** · **10% confidence (mastered)**. Respects Untimed→Timed 90% gate. | Auto-Advance (or user L2R toggle) | `accuracy_pct` & Median ms |
| `zetamac_120` | **Zetamac 120s** | 120s, `+`/`−`: `2–100`, `×`/`÷`: `2–12 × 2–100`. | Auto-Advance | `count` (raw score + Clean-Try %). Bands: `30+` solid · `50–65` screening · `70+` competitive. |
| `optiver_80in8` | **Optiver 80-in-8** | 80 problems, **8 min (480s)** hard clock; mixes 2-decimal `+`/`−`/`×`/`÷`, terminating/rational fractions, `2×2`, ratios, percentages. | **Submit + Skip** | `optiver_net`: **`+1` correct, `−1` wrong or explicitly skipped, `0` unanswered at timeout**. Bands: `56` pass · `65–70+` competitive. |
| `quant_extended` | **Quant Extended** | 180s or 25 problems: **`3×2` mult**, **`6÷2` clean div**, 2-decimal ops, negatives, mixed `frac_dec`. | Auto-Advance / L2R / Submit (auto-switches for decimals/negatives/fractions) | `count`, Median ms, Clean-Try % |
| `facts_2to12` | **2–12 Fact Grid** | Focuses on the **66 commutative facts** (`2 ≤ a ≤ b ≤ 12`) & inverse division (can target weak heatmap cells directly). | Auto-Advance | Automaticity target: `≤1500ms` & `≥90%` |
| `custom` | **Custom Builder** | User picks operations, operand min/max ranges, decimal places (0–2), negatives, duration/count, Timed toggle, and Input Mode. | User-selectable | Persisted to last-used preset |

### 6.2 Core TypeScript Domain Interfaces (`src/engine/types.ts`)

```ts
export type Operation =
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'pct'
  | 'square'
  | 'frac_dec'
  | 'workplace'
  | 'napkin';

export type InputMode = 'auto_advance' | 'left_to_right' | 'submit';

export type ScoreUnit =
  | 'count'          // Zetamac raw score, Quant Extended count
  | 'optiver_net'    // +1 correct, -1 wrong/skipped, 0 unanswered at timeout
  | 'daily7_pts'     // 0..84 banded workplace score
  | 'accuracy_pct'   // 0..100 for adaptive / diagnostic / facts
  | 'ci_hit_rate';   // 0..100 empirical containment rate (Estimathon)

export type ScoringMode =
  | 'standard'        // binary correct/wrong + clean-try tracking
  | 'optiver_neg'     // +1 correct, -1 wrong or skipped, 0 timeout unanswered
  | 'banded_workplace'// 12 (<=0.1%), 10 (<=2%), 4 (<=10%), 0 (>10%)
  | 'napkin_ratio'    // max(guess/truth, truth/guess)
  | 'estimathon_ci';  // [low, high] containment + geometric mean tightness

export type DrillMode =
  | 'diagnostic'
  | 'strategy'
  | 'adaptive'
  | 'zetamac'
  | 'optiver'
  | 'quant_extended'
  | 'facts_2to12'
  | 'custom'
  | 'workplace_daily7'
  | 'workplace_sprint'
  | 'napkin'
  | 'estimathon'
  | 'verbal_interactive';

export type DifficultyTier = 1 | 2 | 3 | 4;

export type SkillTag =
  // Tier 1: Core facts & 2-digit basics
  | 'add_2d_nocarr' | 'add_2d_carry' | 'sub_2d_noborr' | 'sub_2d_borrow'
  | 'mul_fact_easy' | 'mul_fact_hard' | 'div_fact_inv'
  // Tier 2: Multi-digit L2R, friendly shortcuts, anchor %
  | 'add_3d_l2r' | 'add_round_comp' | 'sub_3d_l2r' | 'sub_complement'
  | 'mul_2x1_l2r' | 'mul_3x1_l2r' | 'mul_halve_double' | 'mul_round_adjust'
  | 'mul_friendly_5_25' | 'mul_near_10_11' | 'div_3x1_chunk'
  | 'sq_ending_5' | 'sq_11_30' | 'pct_anchor'
  // Tier 3: 2x2, decimals, negatives, terminating fractions, business
  | 'mul_dist_2x2' | 'div_4x2_chunk' | 'sq_near_anchor'
  | 'dec_add_sub' | 'dec_mul_div' | 'neg_signed'
  | 'frac_dec_terminating' | 'biz_tip_discount' | 'biz_margin_markup' | 'biz_rule_72'
  // Tier 4: Quant / Competition ceiling
  | 'mul_l2r_3x2' | 'div_6x2_chunk' | 'pct_messy' | 'frac_rational_repeating';

export interface WorkedStep {
  expression: string;   // e.g. "48 + 27 = (48 + 2) + (27 - 2)"
  note: string;         // concise reason
  resultText: string;   // e.g. "50 + 25 = 75"
}

export interface WorkedSolution {
  strategyId: string;
  strategyTitle: string;
  steps: WorkedStep[];
  finalText: string;
}

export interface Problem {
  id: string;
  operation: Operation;
  prompt: string;             // visual display string, e.g. "243 × 32"
  spokenText: string;         // TTS string, e.g. "243 times 32"
  expectedAnswer: number;     // canonical numeric answer
  expectedText: string;       // exact display string, e.g. "7776" or "0.375" or "1/3"
  tolerance?: number;         // optional absolute tolerance (e.g. 0.05 for repeating % anchors)
  requireRational?: boolean;  // true for repeating frac_dec exact a/b entry
  operands: number[];         // raw operands for explainProblem() & fact_matrix
  decimalPlaces: number;      // 0, 1, or 2
  allowNegative: boolean;
  allowFraction: boolean;     // true when contextual '/' key should show
  skillTags: SkillTag[];
  tier: DifficultyTier;
  recommendedStrategyId: string;
  referenceHint?: string;     // used only in Strategy Reference Cards / hints
  workedSolution?: WorkedSolution; // guaranteed pre-attached in strategy drills
  meta?: Record<string, unknown>;
}
```

### 6.3 Adaptive Tiered Frontier Sampler & 90% Gate (`src/engine/adaptive.ts`)

#### Priority Weight Formula (Seen Tags Only)
For each **already-seen** eligible `SkillTag` (`attemptsCount > 0`):

```text
stalenessDays      = min(14, max(0, (now - lastPracticedAt) / 86_400_000))
targetMedianMs     = skillTargetLatencyMs(tag)  // e.g., 1500ms facts, 4500ms 2x2, 12000ms 3x2/6÷2
normalizedSlowness = clamp((medianMs / targetMedianMs) - 0.8, 0, 2.5) / 2.5

priority(tag) = 0.15
              + 0.50 * (1 - rollingAccuracy)   // α: error rate dominates
              + 0.25 * normalizedSlowness      // β: slowness relative to ceiling
              + 0.10 * (stalenessDays / 14)    // γ: gentle recency decay
```

#### Strict Bucket Partitioning (Fixes Beginner Quant-Ceiling Flood)
Across every Adaptive session:
1. **65% Weak / Stale Bucket (Seen Tags Only):** Sampled proportionally by `priority(tag)` **exclusively from tags with `attemptsCount > 0`**. Unseen tags can *never* enter this bucket. (If no seen tags exist yet—e.g., user skipped diagnostic—fall back cleanly to Tier 1 tags.)
2. **25% Frontier Bucket (Tier-Ordered Unseen Tags):** Exclusive home for unseen tags (`attemptsCount === 0`), **strictly sorted by `DifficultyTier` (`1 → 2 → 3 → 4`)**. Within a tier, tags are introduced gently; if all tags in a tier have been seen and average accuracy is `≥ 80%`, the frontier advances to the next tier. (Users can still jump directly to Tier 4 anytime via `Quant Extended` or `Custom Builder`.)
3. **10% Confidence Bucket (Mastered Tags):** Already-seen tags with `rollingAccuracy >= 0.90` to maintain automaticity and deliver honest competence feedback.

#### Untimed-Before-Timed Readiness Gate
A skill unlocks its **Timed Ready** badge when:
```ts
const isTimedReady = (stat: SkillStat): boolean =>
  stat.attemptsCount >= 15 && stat.rollingAccuracy >= 0.90;
```
- When `isTimedReady === false`, Adaptive Mode defaults to **untimed** with inline Cleaner Method coaching.
- **SDT Autonomy Override:** A single toggle (`Allow Timed Practice Before 90%`) in Custom Drills and the Adaptive launch card lets the user override the gate at any time.

#### 2–12 Commutative Fact Grid (`2 ≤ a ≤ b ≤ 12` — 66 Unique Facts)
Because multiplication is commutative (`7 × 8 === 8 × 7`), all multiplication and inverse division fact records normalize operands before writing:
```ts
const normalizeFactPair = (x: number, y: number): [number, number] =>
  x <= y ? [x, y] : [y, x]; // guaranteed 2 <= a <= b <= 12 → 66 cells total
```
Computed from the last 10 attempts per normalized pair `(a, b)`:
- **`unseen`:** `attemptsCount === 0`
- **`developing`:** `accuracy < 0.90` OR `medianMs > 3500`
- **`fluent`:** `accuracy >= 0.90` AND `1500 < medianMs <= 3500`
- **`automatic`:** `accuracy >= 0.90` AND `medianMs <= 1500`

### 6.4 Custom Keypad & Input State Machine (`keypadLogic.ts`)

#### Hardware & Ergonomics (`src/components/NumericKeypad.tsx`)
- Built with React Native `Pressable` triggering **`onPressIn`** (touch-down, not release) for minimal input latency and zero OS soft-keyboard bounce.
- **Default Layout:** Calculator (`7-8-9` top row); `1-2-3` Phone dialer toggle in Settings.
- **Feedback:** Subtle `Haptics.impactAsync(Light)` on press-in (toggleable), silent audio by default (optional subtle key click / completion chime toggle in Settings).
- **Contextual Extra Keys (shown only when required by the problem/mode):**
  - `.` — when decimals or banded estimation are active.
  - `−` (negate toggle) — when `allowNegative` is true.
  - `/` — when `allowFraction` is true (accepts exact `a/b` rational input).
  - `Skip` — displayed only in `optiver_neg`.
  - `✓` (Submit) — displayed in `submit` mode only (hidden in `auto_advance` and `left_to_right`).

#### Exact State Machine Transitions

```ts
export interface KeypadState {
  buffer: string;
  cursor: number;          // used in left_to_right mode
  hadCorrection: boolean;  // flips true on backspace, wrong L2R prefix, or invalid auto-advance prefix
  l2rErrorFlash: boolean;  // triggers 180ms subtle coral pulse on wrong leading digit
  status: 'typing' | 'solved' | 'wrong' | 'skipped';
}
```

1. **`auto_advance` (Default for Integer Speed & Zetamac):**
   - Never locks out the user on a typo.
   - Appending a digit appends to `buffer` (capped at `max(expectedLen + 2, 8)` chars).
   - Immediately transitions to `status: 'solved'` when `parseFloat(buffer) === expectedAnswer` with **zero Enter key**.
   - **Silent Clean-Try Telemetry:** `hadCorrection` is set to `true` if the user presses Backspace OR if the current `buffer` is no longer a valid string prefix of `expectedText`.
2. **`left_to_right` (Strict Prefix-Locked L2R — Hidden Length by Default):**
   - **Default (No Magnitude Leak):** Renders committed digits left-to-right followed by a subtle blinking cursor (`7 7 |`) **without** revealing total digit count—forcing the user to estimate magnitude mentally (e.g., whether `47 × 21` is 3 digits or 4 digits).
   - **Optional Training-Wheels Toggle (`Show Digit Slots` in Settings):** Renders fixed `_ _ _ _` placeholders while ramping up on `3×2` and `6÷2`.
   - When the user presses digit `d`:
     - If `d === expectedText[cursor]`: commits digit, increments `cursor`. When `cursor === expectedText.length`, transitions to `status: 'solved'`.
     - If `d !== expectedText[cursor]`: does **NOT** advance cursor; sets `hadCorrection = true` and `l2rErrorFlash = true` (180ms coral flash + subtle error haptic).
3. **`submit` (Automatic for Optiver 80-in-8, Decimals, Negatives, Fractions, Estimation):**
   - Free entry using `0–9`, `⌫`, contextual `.` / `−` / `/`.
   - Pressing `✓`:
     - Parses integers, decimals, or exact `a/b` rational fractions (`b !== 0`).
     - If `requireRational`, requires valid exact equality (`|parsed - expectedAnswer| < 1e-9`).
     - Otherwise matches within `problem.tolerance ?? 1e-6`.
     - In `optiver_neg`: `+1` correct, `−1` wrong.
     - In `banded_workplace` / `napkin_ratio`: delegates to `estimation.ts` scorer.
   - Pressing `Skip` (in `optiver_neg`): immediately transitions to `status: 'skipped'` (`−1` score).
   - **At timeout in `optiver_neg`:** All remaining unanswered questions score **`0`** (never `−1`).

---

## 7. FSRS Anchor Fact Cache (`ts-fsrs`)

Strictly scoped to **finite, high-leverage lookup caches**—never random arithmetic drills—preventing review backlogs while eliminating live working-memory load during real calculations.

### 7.1 `ts-fsrs` Integration (`src/engine/fsrs.ts`)

- Uses the official pure-TypeScript **`ts-fsrs`** library (zero native dependencies, 100% Expo Go and Vitest compatible).
- **Model Selection Policy:**
  - Use **FSRS-7** (34 parameters, split short-term/long-term stability) if exported by the installed stable release of `ts-fsrs`.
  - Fall back cleanly to **FSRS-6** (21 parameters, personalized forgetting curve, same-day review stability) otherwise.
  - Configure `request_retention: 0.90`, `enable_fuzz: true`, and **native intraday learning steps** (e.g., `['1m', '10m']`) so pressing **`Again`** schedules `now + 10 min` (never erroneously clamping to `max(1, round(I))` days!).

### 7.2 Motor-Latency-Normalized Auto-Grading (`src/app/fsrs-review.tsx`)

Raw latency penalizes 5–6 character answers like `65536` (`2¹⁶`) or `0.0625` (`1/16`) due to pure thumb typing time. Biancadonk normalizes latency by answer length before suggesting a rating:

```ts
const MOTOR_MS_PER_EXTRA_CHAR = 250; // conservative thumb-entry allowance per char beyond the first

export function computeEffectiveMs(responseMs: number, expectedText: string): number {
  const extraChars = Math.max(0, expectedText.length - 1);
  return Math.max(0, responseMs - MOTOR_MS_PER_EXTRA_CHAR * extraChars);
}
```

1. Card displays prompt (e.g., `3/8 as decimal?`, `23² = ?`, `1/7 as percent (≈1 dp)?`).
2. User types answer via direct-entry `NumericKeypad` (checked against `card.tolerance ?? 1e-6`, or exact fraction if entered as `a/b`).
3. Rating is **auto-suggested** using `effectiveMs`:
   - Wrong answer → **`Again (1)`** (intraday step, e.g., `10m`)
   - Correct, `effectiveMs > 4000` → **`Hard (2)`**
   - Correct, `1500 ≤ effectiveMs ≤ 4000` → **`Good (3)`**
   - Correct, `effectiveMs < 1500` → **`Easy (4)`**
4. A crisp **1-tap rating override bar** (`Again · Hard · Good · Easy`, auto-selected pill highlighted + projected next intervals directly from `ts-fsrs`) lets the user override before tapping `Next`.

### 7.3 The 4 Curated Anchor Decks (`src/engine/anchorDecks.ts`)

Default daily new-card cap: **5 new cards/day** (configurable `1–20` in Settings, `<3 min/day`).

| Deck ID | Title | Default | Size | Contents, Tolerances & Shortcut Hints |
|---|---|---|---|---|
| `fractions_pct` | **Fractions ↔ Decimals ↔ %** | **ON** | ~34 cards | Halves, thirds, quarters, fifths, sixths, sevenths (`1/7 ≈ 14.3%`), eighths (`3/8 = 0.375`), ninths, twelfths, sixteenths (`1/16 = 6.25%`). Repeating `%` anchors carry explicit **`tolerance: 0.05`** (±0.05 pp); repeating decimal cards carry **`tolerance: 0.005`** or accept exact `a/b`. |
| `squares_30` | **Squares (11²–30²)** | **ON** | 20 cards | `11²` through `30²` with algebraic anchor hints (e.g., `24² = 25² − 49 = 576`). Exact match. |
| `cubes_pow2` | **Cubes & Powers of 2** | Toggle | ~23 cards | `3³`–`12³` and `2⁴`–`2¹⁶` (`65,536`). Motor-normalized latency keeps `65536` fair! |
| `napkin_constants` | **Napkin & Quant Constants** | Toggle | ~22 cards | `8,760 hrs/yr`, `86,400 s/day`, `3.15×10⁷ s/yr`, `√2 ≈ 1.414`, `√3 ≈ 1.732`, `√5 ≈ 2.236`, `π`, `e`, `ln(2) ≈ 0.693`, `ln(10) ≈ 2.303`, `Rule of 72`, `10³/10⁶/10⁹` byte/latency anchors with sensible rounding `tolerance`. |

---

## 8. Stage 3 — Real-World Transfer Modes

### 8.1 Workplace Daily 7 & Sprint (`src/engine/estimation.ts`)

- **Deterministic Daily 7:** Seeded by local ISO date (`YYYY-MM-DD`) via Mulberry32 PRNG so every calendar day produces a fresh, repeatable 7-problem workplace set (~2 min). Also offers unlimited **Workplace Sprint** (60s / 120s).
- **Problem Categories:** Restaurant/service tips (`15%, 17%, 18%, 20%`), stacked discounts (`25% off then extra 15% off`), **margin vs. markup** conversions, invoice tax & subtotal checks, compound growth via **Rule of 72**, unit-rate value comparisons, and basis-point changes.
- **Banded Accuracy Scoring:**

| Band | Relative Error `|guess − truth| / |truth|` | Points | Color Cue |
|---|---|---|---|
| **Exact** | `≤ 0.1%` (or exact rounding to cent) | **12 pts** | Emerald |
| **Sharp** | `≤ 2.0%` | **10 pts** | Soft Sky / Teal |
| **Ballpark** | `≤ 10.0%` | **4 pts** | Amber |
| **Miss** | `> 10.0%` | **0 pts** | Coral |

- **Daily Summary:** Clean 7-tile band grid (e.g., `🟩🟩🟨🟩🟩🟩🟥 · 68/84 pts`) stored in `daily_sets` with expandable worked decompositions for every item.

### 8.2 Parametric Napkin Math (Infinite Replay — Replaces Static Fermi Bank)

Instead of a static 55-riddle trivia bank that exhausts in two weeks, v1 ships **9 parametric first-principles templates** with randomized realistic quantities (`QPS`, payload sizes, node counts, cloud rates, bandwidth, latency, cache ratios, compounding periods) so practice stays fresh indefinitely:

1. **Daily Storage Growth:** `QPS × avg_payload_KB × 86,400 s/day` → GB or TB/day.
2. **Annual Cloud Fleet Cost:** `nodes × $/hr × 8,760 hrs/yr` → $/yr (or $/mo).
3. **Network Transfer Duration:** `dataset_GB ÷ throughput_Mbps` (remembering `8 bits = 1 byte`) → seconds/minutes.
4. **Memory / NVMe Sequential Scan:** `data_GB ÷ bandwidth_GB/s` → ms or seconds.
5. **Peak-to-Average Traffic & Headroom:** `daily_requests ÷ 86,400 × peak_multiplier` → peak QPS.
6. **Cache Hit-Rate DB Savings:** `total_QPS × (1 − hit_rate)` → origin DB QPS + read cost savings.
7. **Annualized Unit Economics / LTV:** `ARPU × gross_margin ÷ monthly_churn` → LTV (or payback months).
8. **Compound Scale / Rule of 72:** `starting_metric` growing at `r%/mo` or `r%/yr` over `N` periods.
9. **Tail/Batch Compute Budget:** `jobs/day × sec/job × vCPUs ÷ 3,600` → core-hours/day.

- **Ratio Scoring:** `ratio = max(guess / truth, truth / guess)` (`≤1.2×` Pinpoint · `≤2×` Strong · `≤5×` Reasonable · `>5×` Off Order) with a crisp worked multiplicative factor chain using the exact generated parameters.

### 8.3 Estimathon Confidence Intervals (Calibration Training)

Backed by parametric Napkin Math templates plus randomized high-order arithmetic estimation (e.g., `47,300 × 8,920`, `7.4⁸`, compound growth ranges).
- User enters a **`[low, high]` interval** targeting ~90% confidence that `low ≤ truth ≤ high`.
- **No synthetic single-item `missPenalty`.** Instead, Biancadonk tracks the two honest metrics that actually train calibration:
  1. **Empirical Hit Rate (%)** = `hits / total_intervals` (**target band: `85–95%`**; flags `<85%` as *Overconfident* and `>95%` as *Too Wide*).
  2. **Geometric Mean Tightness (on hits)** = `exp(mean(ln(high / low)))` — e.g., `1.8×` average interval width (lower is sharper, computed strictly across contained intervals).

### 8.4 Spoken / Audio-Only Verbal Mode (`src/engine/verbal.ts` + `expo-speech`)

#### Natural Speech Formatter (`toSpokenPrompt`)
- `48 + 37` → `"48 plus 37"`
- `83 − 39` → `"83 minus 39"`
- `243 × 32` → `"243 times 32"`
- `144 ÷ 12` → `"144 divided by 12"`
- `17% of 240` → `"17 percent of 240"`
- `3/8 + 0.625` → `"three eighths plus 0.625"`
- `−14 + 27` → `"negative 14 plus 27"`

#### Mode A — Interactive Audio-Only (inside `drill.tsx`)
- Stimulus text is **hidden behind a calm audio pulse indicator** so calculation stays strictly auditory.
- Large **`Replay`** button and subtle **`Peek`** toggle (peek is logged in `peeked_audio` without shaming).
- User answers directly on `NumericKeypad` (Auto-Advance or Submit).

#### Mode B — Hands-Free Paced Runner (`src/app/verbal-handsfree.tsx`)
- **`onDone`-Driven Timing (Fixes Android TTS Drift):**
  `THINK_PAUSE` **never** starts from a fixed `setTimeout` at `Speech.speak(...)` invocation. Instead, the state machine advances strictly inside the `Speech.speak(text, { rate, onDone, onError })` callbacks, eliminating 150–400 ms Android TTS startup drift:
  `IDLE` → `SPEAK_PROBLEM` (`onDone`→) → `THINK_PAUSE` (`3s–10s` visual ring) → `SPEAK_ANSWER` (optional spoken shortcut hint, `onDone`→) → `BRIEF_GAP (1.5s)` → next problem.
- **Pocket Touch-Shield Overlay:** Paired with `expo-keep-awake`, a full-screen OLED-matte dark **"Slide to Unlock"** touch-shield prevents accidental pocket presses while walking/running (with large minimal `Play/Pause` only when unlocked).
- **Explicit UX Notice:** Concise one-line footnote inside the runner: *"Keep this shield open for walking — pressing Android's power button pauses TTS on most devices."*

---

## 9. Calm Competence Dashboard, Visual System & Habit Mechanics

### 9.1 Visual Design Tokens (`src/theme/tokens.ts`)

Crisp, calm, high-contrast typography using monospace numerals with `fontVariant: ['tabular-nums']` so digits never jitter horizontally during rapid updates.

| Token | **Dark Obsidian (Default)** | **Light Paper** | **Monochrome Minimal** |
|---|---|---|---|
| `bg.canvas` | `#0B0F14` | `#F6F7F9` | `#09090B` |
| `bg.surface` | `#131A23` | `#FFFFFF` | `#141416` |
| `bg.elevated` | `#1C2633` | `#ECEFF3` | `#1E1E22` |
| `border.subtle` | `#243142` | `#D7DEE7` | `#2A2A30` |
| `text.primary` | `#E6EDF5` | `#111827` | `#F4F4F5` |
| `text.secondary` | `#8FA0B5` | `#526071` | `#A1A1AA` |
| `accent.primary` | `#34D399` (Calm Emerald) | `#059669` | `#E4E4E7` |
| `state.automatic` | `#10B981` (Emerald) | `#059669` | `#FAFAFA` |
| `state.fluent` | `#38BDF8` (Soft Sky) | `#0284C7` | `#A1A1AA` |
| `state.developing` | `#F59E0B` (Warm Amber) | `#D97706` | `#71717A` |
| `state.miss` | `#F87171` (Muted Coral) | `#DC2626` | `#52525B` |

### 9.2 Navigation & Screen Breakdown

**Bottom Tab Bar (4 Clean Tabs):**
1. **`Train` (`(tabs)/index.tsx`)**
   - Calm greeting + **Zero-Guilt Weekly Cadence Ring** (hideable in Settings).
   - Primary CTA card: **Adaptive Session** (shows current weak focus, current frontier tier, & Untimed/Timed status).
   - **Anchor Fact Cache** card (shows exact due count, e.g., `7 due · 5 new`, opens `fsrs-review.tsx`).
   - Benchmark & Quant Grid: **Zetamac 120s** (with PB in `count`), **Optiver 80-in-8** (with PB in `optiver_net`), **Quant Extended**, **2–12 Fact Grid**.
   - **Custom Drill Builder** button (opens `CustomDrillSheet.tsx`).
2. **`Learn` (`(tabs)/learn.tsx`)**
   - All **14 Strategy Reference Cards** grouped under 4 modules (`Add & Sub`, `Multiplication Core`, `Multi-Digit & Powers`, `Applied Numeracy`).
   - Each row displays strategy title, algebraic tagline, and honest mastery pill (`New` · `Practicing` · `Timed Ready ≥90%`).
   - Opens `lesson/[id].tsx`.
3. **`Transfer` (`(tabs)/transfer.tsx`)**
   - **Workplace Daily 7** hero card (shows today's date, completion status, or 7/7 band summary grid + Sprint launcher).
   - **Parametric Napkin Math** card (infinite-replay template picker or random mix + median ratio).
   - **Estimathon Calibration Intervals** card (Empirical Hit Rate % + Geometric Mean Tightness).
   - **Spoken / Audio-Only Verbal** split card: **Interactive Audio-Only** + **Hands-Free Runner** (`verbal-handsfree.tsx`).
4. **`Stats` (`(tabs)/stats.tsx`)**
   - **Personal Best Ledger (strictly partitioned by `mode` + `score_unit`):** Zetamac 120s (`count`), Optiver 80-in-8 (`optiver_net`), Best Daily 7 (`daily7_pts`), Best Clean-Try session (`accuracy_pct`).
   - **Per-Operation SVG Trend Charts:** Toggle `7d / 30d` and metric (`Median ms` / `First-Try Clean %`), strictly filtered by compatible `score_unit`.
   - **Interactive 2–12 Fact Grid SVG (66 Commutative Facts):** Triangular/symmetric layout covering `2 ≤ a ≤ b ≤ 12`. Color reflects `unseen / developing / fluent / automatic`. Tapping any cell displays attempts, accuracy %, median ms, and a 1-tap `Drill Weak Cells` action.
   - **Top 5 Weak Skill Tags:** Honest breakdown with accuracy, median ms, and 1-tap `Drill This Tag`.
   - Gear icon top-right → **`settings.tsx`**.

### 9.3 Zero-Guilt Consistency Cadence

- **Cadence Rule:** Tracks **active days** (`>= 1` completed session or FSRS review) over a rolling 14-day window with **2 automatic grace days** built in. Missing a sick or travel day absorbs a grace day silently—no red alarms, no guilt copy, no paid shields.
- **Hideable:** A single Settings toggle (`Show Consistency Ring`) hides cadence entirely for pure minimalist mode.

### 9.4 Settings Screen (`src/app/settings.tsx`)

- Theme selector (`Dark Obsidian` / `Light Paper` / `Monochrome Minimal`)
- Keypad layout (`Calculator 7-8-9` / `Phone 1-2-3`)
- Haptic feedback toggle (default ON) & soft sound clicks toggle (default OFF)
- **L2R Input:** `Show Digit Slots (Training Wheels)` toggle (default **OFF** — hides magnitude!)
- Auto-show Cleaner Method in untimed drills toggle (default ON)
- Allow timed override before 90% accuracy gate (default OFF)
- FSRS (`ts-fsrs`): Daily new card cap (`1–20`, default `5`) + Deck toggles (`fractions_pct` ON, `squares_30` ON, `cubes_pow2` OFF, `napkin_constants` OFF)
- Verbal TTS default speech rate (`0.85×–1.3×`) & default think pause (`3s–10s`)
- Consistency ring toggle
- Data Ownership: **Export All Data (JSON)**, **Export Attempts (CSV)**, and double-confirmed **Reset Local Data**.

---

## 10. Offline SQLite Schema & Atomic Persistence

Database file: `biancadonk.db` (100% local on Android device storage, opened via `expo-sqlite`).

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- 1. Every answered item (drives latency medians, clean-try accuracy, review history, exports)
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  mode TEXT NOT NULL,                -- DrillMode
  operation TEXT NOT NULL,           -- Operation
  prompt TEXT NOT NULL,
  expected_answer REAL NOT NULL,
  expected_text TEXT NOT NULL,
  user_answer TEXT NOT NULL,
  is_correct INTEGER NOT NULL,       -- 0 or 1
  band TEXT,                         -- 'exact' | 'sharp_2pct' | 'ballpark_10pct' | 'miss' | 'napkin' | 'ci_hit' | 'ci_miss'
  ratio_error REAL,                  -- Napkin / Estimathon ratio (high/low on CI)
  score_points INTEGER NOT NULL DEFAULT 0,
  response_ms INTEGER NOT NULL,
  first_try_clean INTEGER NOT NULL,  -- 1 if zero backspaces & zero invalid prefixes
  peeked_audio INTEGER NOT NULL DEFAULT 0,
  input_mode TEXT NOT NULL,          -- 'auto_advance' | 'left_to_right' | 'submit' | 'skipped' | 'timeout'
  is_timed INTEGER NOT NULL,         -- 0 or 1
  skill_tags TEXT NOT NULL,          -- JSON array of SkillTag
  strategy_id TEXT                   -- recommendedStrategyId
);

CREATE INDEX IF NOT EXISTS idx_attempts_session ON attempts(session_id);
CREATE INDEX IF NOT EXISTS idx_attempts_ts ON attempts(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_op_ts ON attempts(operation, timestamp DESC);

-- 2. Completed session summaries (partitioned cleanly by mode + score_unit)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  ended_at INTEGER NOT NULL,
  mode TEXT NOT NULL,
  score_unit TEXT NOT NULL,          -- 'count' | 'optiver_net' | 'daily7_pts' | 'accuracy_pct' | 'ci_hit_rate'
  preset_id TEXT,
  is_timed INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  total_count INTEGER NOT NULL,
  correct_count INTEGER NOT NULL,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  clean_count INTEGER NOT NULL,
  score REAL NOT NULL,
  median_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_mode_unit_score ON sessions(mode, score_unit, score DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_ended ON sessions(ended_at DESC);

-- 3. Per-skill-tag mastery (powers adaptive weak-spot sampler & Untimed->Timed 90% gate)
CREATE TABLE IF NOT EXISTS skill_stats (
  skill_tag TEXT PRIMARY KEY,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  recent_results TEXT NOT NULL DEFAULT '[]', -- JSON ring buffer (last 20): [{ok, ms, clean}]
  rolling_accuracy REAL NOT NULL DEFAULT 0,
  rolling_clean_rate REAL NOT NULL DEFAULT 0,
  median_ms INTEGER NOT NULL DEFAULT 0,
  timed_unlocked INTEGER NOT NULL DEFAULT 0, -- 1 when attempts_count >= 15 && rolling_accuracy >= 0.90
  last_practiced_at INTEGER NOT NULL DEFAULT 0
);

-- 4. Normalized 2–12 commutative multiplication & inverse division grid (66 unique pairs)
CREATE TABLE IF NOT EXISTS fact_matrix (
  a INTEGER NOT NULL,
  b INTEGER NOT NULL,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  recent_ms TEXT NOT NULL DEFAULT '[]',      -- JSON last 10 response_ms
  recent_ok TEXT NOT NULL DEFAULT '[]',      -- JSON last 10 booleans (0/1)
  median_ms INTEGER NOT NULL DEFAULT 0,
  accuracy REAL NOT NULL DEFAULT 0,
  last_practiced_at INTEGER NOT NULL DEFAULT 0,
  CHECK (a >= 2 AND b <= 12 AND a <= b),
  PRIMARY KEY (a, b)
);

-- 5. FSRS Anchor Fact Cache (ts-fsrs FSRS-7 / FSRS-6 compatible state)
CREATE TABLE IF NOT EXISTS fsrs_cards (
  card_id TEXT PRIMARY KEY,
  deck_id TEXT NOT NULL,             -- 'fractions_pct' | 'squares_30' | 'cubes_pow2' | 'napkin_constants'
  prompt TEXT NOT NULL,
  answer TEXT NOT NULL,
  numeric_value REAL,
  tolerance REAL,                    -- e.g. 0.05 for repeating % anchors (1/7 ≈ 14.3%)
  hint TEXT,
  state INTEGER NOT NULL DEFAULT 0,  -- 0=New, 1=Learning, 2=Review, 3=Relearning
  stability REAL NOT NULL DEFAULT 0,
  difficulty REAL NOT NULL DEFAULT 0,
  elapsed_days INTEGER NOT NULL DEFAULT 0,
  scheduled_days INTEGER NOT NULL DEFAULT 0,
  learning_steps INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  due_at INTEGER NOT NULL DEFAULT 0,
  last_review_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_fsrs_due ON fsrs_cards(deck_id, due_at);

-- 6. Daily 7 Workplace completions (stores deterministic day ledger + band summary)
CREATE TABLE IF NOT EXISTS daily_sets (
  date_key TEXT PRIMARY KEY,         -- 'YYYY-MM-DD' local date
  completed_at INTEGER NOT NULL,
  total_points INTEGER NOT NULL,
  max_points INTEGER NOT NULL,       -- 84
  bands_json TEXT NOT NULL           -- JSON array of 7 bands
);

-- 7. Key-value app state (onboarding flag, settings mirror, strategy lesson status, FSRS daily new counter)
CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

### 10.1 Atomic Write Contract (`src/db/repositories.ts`)

Every completed attempt writes to **`attempts`**, **`skill_stats`**, and (when applicable) **`fact_matrix`** inside a **single `db.withTransactionSync(...)` block** so JSON ring buffers can never drift from the authoritative `attempts` log if the app is killed mid-write.

### 10.2 Local Export Format (`src/db/exporter.ts`)

- **JSON Export (`biancadonk-export-YYYY-MM-DD.json`):** Contains schema version, export timestamp, and full arrays for `sessions`, `attempts`, `skill_stats`, `fact_matrix`, `fsrs_cards`, and `daily_sets`.
- **CSV Export (`biancadonk-attempts-YYYY-MM-DD.csv`):** Flat RFC-4180 CSV of all `attempts` rows (`timestamp,mode,operation,prompt,expected_text,user_answer,is_correct,first_try_clean,band,ratio_error,score_points,response_ms,input_mode,is_timed,skill_tags`) ready for Excel, Python, or pandas analysis.
- Written to `FileSystem.cacheDirectory` and opened via Android's native share sheet (`Sharing.shareAsync`).

---

## 11. Phased Implementation Roadmap, Deferred Scope & Verification

### 11.1 Build Phases

| Phase | Deliverables | Exit Gate |
|---|---|---|
| **Phase 1: Foundation, Core Engine & Drill Loop** | Scaffold Expo TS project (`com.personal.biancadonk`), `eas.json` (`preview` APK profile), `tsconfig`, `vitest`, `tokens.ts`, `schema.ts`/`database.ts`, `repositories.ts` (with `withTransactionSync`), `types.ts`, `generator.ts` (3×2, 6÷2, decimals, terminating/rational `frac_dec`), `strategies.ts` (`explainProblem` scoped cleanly), `keypadLogic.ts` (hidden-length L2R + optional slots toggle), `NumericKeypad.tsx`, `StimulusDisplay.tsx`, `WorkedStepCard.tsx`, and `drill.tsx` + `SessionReview.tsx`. | Engine Vitest tests green, `tsc --noEmit` 0 errors, full drill loop runnable in Expo Go with Auto-Advance, hidden-length L2R, and Submit+Skip. |
| **Phase 2: Diagnostic, Stage 1 Reference Cards & Stage 2 Adaptivity** | Author all 14 Strategy Reference Cards + `learn.tsx` + `lesson/[id].tsx`; build `diagnostic.ts` + `diagnostic.tsx`; build `adaptive.ts` (strict seen-only 65% bucket, tiered 25% frontier, 90% gate, 66-fact commutative normalization); wire `(tabs)/index.tsx` (`Train`), `CustomDrillSheet.tsx`, Zetamac 120s, Optiver 80-in-8 (`0` unanswered timeout), and Quant Extended presets. | Diagnostic, adaptive & strategy tests green; Stage 1 → Stage 2 flow and Optiver `+1/−1/0` scoring persist atomically to SQLite. |
| **Phase 3: `ts-fsrs` Anchor Cache & Stage 3 Transfer Modes** | Install `ts-fsrs`; implement `fsrs.ts` (FSRS-7 if available, else FSRS-6 + motor-latency normalization + intraday `Again`) + `anchorDecks.ts` (4 decks with per-card `tolerance`) + `fsrs-review.tsx`; implement `estimation.ts` (Daily 7 + 9 Parametric Napkin templates + Estimathon CI hit rate / geometric mean tightness) + `verbal.ts` (`toSpokenPrompt` + `onDone` runner FSM); wire `expo-speech` + `expo-keep-awake`, `verbal-handsfree.tsx` (Slide-to-Unlock pocket shield), and `(tabs)/transfer.tsx`. | FSRS, estimation, and verbal Vitest tests green; Daily 7 determinism, Estimathon calibration metrics, and `onDone` TTS modes work cleanly. |
| **Phase 4: Competence Dashboard, Settings, Export & Packaging Verification** | Build SVG `MasteryHeatmap.tsx` (2–12 commutative 66-fact grid), `TrendCharts.tsx` (partitioned by `mode`+`score_unit`), `CadenceRing.tsx` (grace days), `(tabs)/stats.tsx`, `settings.tsx` (themes, keypad layout, L2R slots toggle, deck toggles), and `exporter.ts` (JSON/CSV). Run full static & bundle verification. | All Vitest suites pass, `tsc --noEmit` 0 errors, `npx expo export --platform android` exits cleanly with zero bundling errors. |

### 11.2 Deferred to Post-v1 (Explicit Scope Boundary)

- **Static Fermi Trivia Bank (~30 curated riddles):** Deferred because solo users exhaust static banks quickly; infinite-replay Parametric Napkin Math covers v1 estimation better.
- **Local Daily Notifications (`expo-notifications`):** Deferred to avoid Expo Go permission/channel quirks for a toggle that defaults to OFF; revisit once running standalone EAS preview APKs.
- **Native Background Audio Service:** True screen-off pocket TTS requires ejecting / custom native Android foreground service (`react-native-track-player` or native module); v1 uses `expo-keep-awake` + Slide-to-Unlock pocket shield inside Expo Go.

### 11.3 Automated Verification Suite

1. **Unit Tests (`npx vitest run`):**
   - `generator.test.ts` — 1,000+ generated problems per operation verifying operand bounds, exact integer quotients (including `6÷2`), zero divide-by-zero, decimal precision without IEEE-754 drift, terminating denominators in decimal `frac_dec`, and exact rational handling for repeating fractions.
   - `strategies.test.ts` — Verifies every reference card's 2 static examples, pattern-matched untimed generators, and `explainProblem()` high-leverage identities + clean L2R fallback converging to `expectedAnswer`.
   - `keypadLogic.test.ts` — Tests `auto_advance` instant completion & silent `hadCorrection` tracking, hidden-length `left_to_right` prefix locking (and optional slots mode) with coral flash without cursor advance, `submit` fraction/decimal/negative parsing, and `optiver_neg` `+1/−1/0` timeout scoring.
   - `adaptive.test.ts` — Verifies unseen tags **never** enter the 65% weak bucket, 25% frontier respects Tiers `1 → 2 → 3 → 4`, `>=15 && >=0.90` Untimed→Timed gate boundary, and `(min(a,b), max(a,b))` 66-fact commutative normalization & banding.
   - `fsrs.test.ts` — Verifies `ts-fsrs` integration (FSRS-7/6 active), motor-latency normalization (`effectiveMs` keeps `65536` / `0.0625` fair), intraday `Again` scheduling (`+10 min`, never clamped to 1 day), per-card repeating `tolerance`, and daily new-card cap.
   - `estimation.test.ts` — Tests Exact (`≤0.1%`), Sharp (`≤2%`), Ballpark (`≤10%`), Miss boundaries, date-seeded Daily 7 determinism, all 9 Parametric Napkin templates, and Estimathon Empirical Hit Rate + Geometric Mean Tightness (confirming zero synthetic `missPenalty`).
   - `verbal.test.ts` — Tests natural speech formatting (no raw `×`/`÷`/`−` tokens left unspoken) and `onDone`-driven Hands-Free runner FSM transitions.
   - `diagnostic.test.ts` — Tests progressive ladder, recommendation ranking, and non-blocking profile seeding.
2. **TypeScript Strict Check:** `npx tsc --noEmit` exits with `0` errors.
3. **Android Production Bundle Check:** `npx expo export --platform android` exits with `0` errors.

### 11.4 Manual QA Checklist (Android Device via Expo Go / EAS APK)

- **First Launch:** Run 90s diagnostic → confirm Top 3 Strategy Recommendations appear and SQLite persists results atomically; clear/reinstall and verify Skip bypasses cleanly.
- **Keypad Latency:** Run Zetamac 120s → verify zero soft-keyboard popup, crisp `onPressIn` haptics, instant auto-advance with no Enter key, and accurate Clean-Try % after deliberate backspace.
- **Hidden-Length L2R Mode:** Trigger `3×2` multiplication in L2R mode → verify total digit count is hidden (committed digits + blinking cursor), wrong leading digit flashes coral without advancing; toggle `Show Digit Slots` in Settings and confirm `_ _ _ _` renders.
- **Optiver 80-in-8:** Verify 8-minute countdown, `+1` correct / `−1` wrong / `−1` skipped / **`0` unanswered at timeout**, contextual `.` and `/` keys, and zero mid-session interruptions.
- **Stage-Aware Coaching:** Miss an item in *untimed* Strategy Practice → verify inline Cleaner Method card appears immediately; miss an item in *timed* Zetamac → verify zero interruption and card appears in Post-Session Review.
- **FSRS Anchor Cache:** Review 5+ cards including `1/7` (`±0.05 pp`) and `2¹⁶ = 65536` (verify motor-normalized rating doesn't unfairly downgrade), press `Again` and verify `+10m` intraday step, test 1-tap override, force-close and reopen offline.
- **Stage 3 Transfer:** Complete today's Workplace Daily 7 (check 7/7 band grid & reload determinism), run multiple Parametric Napkin templates (verify fresh randomized numbers), test Estimathon Hit Rate + Geometric Mean Tightness, and verify Android TTS `onDone` pause timing + Slide-to-Unlock pocket touch-shield in Hands-Free Runner.
- **Dashboard & Export:** Confirm `2–12 Fact Grid` pools `7×8` and `8×7` into the same cell (`66` cells total), verify PBs/TrendCharts partition cleanly by `score_unit`, toggle themes, and share valid JSON & CSV exports.

---

*End of Specification v2.0 — Review and confirm to begin Phase 1 implementation.*
