export const SCHEMA_V2_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA busy_timeout = 5000;
PRAGMA foreign_keys = ON;

-- 1. Every answered item (backward-compatible with v1 biancadonk.db)
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  mode TEXT NOT NULL,
  operation TEXT NOT NULL,
  prompt TEXT NOT NULL,
  expected_answer REAL NOT NULL,
  expected_text TEXT NOT NULL,
  user_answer TEXT NOT NULL,
  is_correct INTEGER NOT NULL,
  band TEXT,
  ratio_error REAL,
  score_points INTEGER NOT NULL DEFAULT 0,
  response_ms INTEGER NOT NULL,
  first_try_clean INTEGER NOT NULL,
  peeked_audio INTEGER NOT NULL DEFAULT 0,
  input_mode TEXT NOT NULL,
  is_timed INTEGER NOT NULL,
  skill_tags TEXT NOT NULL,
  strategy_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_attempts_ts ON attempts(timestamp DESC);

-- 2. Per-skill-tag mastery (powers adaptive weak-spot sampler & mastery-gated tiers)
CREATE TABLE IF NOT EXISTS skill_stats (
  skill_tag TEXT PRIMARY KEY,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  recent_results TEXT NOT NULL DEFAULT '[]',
  recent_clean_ms TEXT NOT NULL DEFAULT '[]',
  rolling_accuracy REAL NOT NULL DEFAULT 0,
  rolling_clean_rate REAL NOT NULL DEFAULT 0,
  median_ms INTEGER NOT NULL DEFAULT 0,
  median_clean_ms INTEGER NOT NULL DEFAULT 0,
  timed_unlocked INTEGER NOT NULL DEFAULT 0,
  last_practiced_at INTEGER NOT NULL DEFAULT 0,
  next_retest_at INTEGER NOT NULL DEFAULT 0,
  retest_stage INTEGER NOT NULL DEFAULT 0
);

-- 3. Normalized 2-12 commutative multiplication & inverse division grid
CREATE TABLE IF NOT EXISTS fact_matrix (
  a INTEGER NOT NULL,
  b INTEGER NOT NULL,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  recent_ms TEXT NOT NULL DEFAULT '[]',
  recent_ok TEXT NOT NULL DEFAULT '[]',
  median_ms INTEGER NOT NULL DEFAULT 0,
  accuracy REAL NOT NULL DEFAULT 0,
  last_practiced_at INTEGER NOT NULL DEFAULT 0,
  CHECK (a >= 2 AND b <= 12 AND a <= b),
  PRIMARY KEY (a, b)
);

-- 4. Owned Wikimedia PD Collectibles (basis-point M_persist derived via SQL SUM)
CREATE TABLE IF NOT EXISTS collectibles_owned (
  card_id TEXT PRIMARY KEY,
  highest_tier INTEGER NOT NULL,
  count_plain INTEGER NOT NULL DEFAULT 0,
  count_silver INTEGER NOT NULL DEFAULT 0,
  count_gold INTEGER NOT NULL DEFAULT 0,
  first_acquired_at INTEGER NOT NULL,
  last_acquired_at INTEGER NOT NULL
);

-- 5. Idempotency ledger (prevents double-tap capsule debit races)
CREATE TABLE IF NOT EXISTS txn_ledger (
  idempotency_key TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  delta_sparks INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- 6. Key-value app state (settings, sparks, dupe_pity, active_boost, flow fields)
CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
