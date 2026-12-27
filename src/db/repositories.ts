import type {
  CloudPreferences,
  CloudSaveSnapshot,
  CloudSaveSummary,
  FactMatrixSnapshotRow,
} from '@/cloud/snapshot';
import {
  computeMedian,
  computeNextRetestAt,
  normalizeFactPair,
  toLocalDateKey,
} from '@/engine/adaptive';
import {
  BASE_PERSIST_BPS,
  computeCapsuleCost,
  consumeBoostQuestion,
  rollCapsule,
} from '@/engine/economy';
import type { PersistedFlowFields } from '@/engine/flowDirector';
import type {
  ActiveBoost,
  AttemptRecord,
  CollectibleTier,
  EconomyState,
  OwnedCollectible,
  RecentResult,
  SkillStat,
  SkillTag,
} from '@/engine/types';
import { initDatabase } from './database';

const SPARKS_KEY = 'econ_sparks';
const PITY_KEY = 'econ_dupe_pity';
const BOOST_KEY = 'econ_active_boost';
const FLOW_KEY = 'flow_persisted_v2';
const PREFS_KEY = 'biancadonk_v2_prefs';
const LOCAL_REV_KEY = 'local_progress_rev';
const CLOUD_SYNCED_REV_KEY = 'cloud_last_synced_rev';
const CLOUD_SYNCED_AT_KEY = 'cloud_last_synced_at';
const CLOUD_RESTORED_ATTEMPTS_KEY = 'cloud_restored_attempts';
const CLOUD_RESTORED_CORRECT_KEY = 'cloud_restored_correct';

function bumpLocalProgressRevSync(db: ReturnType<typeof initDatabase>): void {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM app_state WHERE key = ?', [LOCAL_REV_KEY]);
  const next = (row ? Math.floor(Number(row.value) || 0) : 0) + 1;
  db.runSync(
    'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [LOCAL_REV_KEY, String(next)]
  );
}

export function getAppState(key: string): string | null {
  const db = initDatabase();
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM app_state WHERE key = ?', [key]);
  return row?.value ?? null;
}

export function setAppState(key: string, value: string): void {
  const db = initDatabase();
  db.runSync(
    'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value]
  );
}

/**
 * Single source of truth for M_persist in integer basis points (100 = 1.00x).
 * Eliminates IEEE-754 float drift completely.
 */
export function getPersistBps(): number {
  const db = initDatabase();
  const row = db.getFirstSync<{ bonus: number | null }>(
    `SELECT SUM(CASE highest_tier WHEN 1 THEN 5 WHEN 2 THEN 12 WHEN 3 THEN 25 ELSE 0 END) AS bonus
     FROM collectibles_owned`
  );
  return BASE_PERSIST_BPS + (row?.bonus ?? 0);
}

export function getOwnedCollectibles(): OwnedCollectible[] {
  const db = initDatabase();
  const rows = db.getAllSync<{
    card_id: string;
    highest_tier: number;
    count_plain: number;
    count_silver: number;
    count_gold: number;
    first_acquired_at: number;
    last_acquired_at: number;
  }>('SELECT * FROM collectibles_owned ORDER BY highest_tier DESC, last_acquired_at DESC');

  return rows.map((r) => ({
    cardId: r.card_id,
    highestTier: r.highest_tier as CollectibleTier,
    countPlain: r.count_plain,
    countSilver: r.count_silver,
    countGold: r.count_gold,
    firstAcquiredAt: r.first_acquired_at,
    lastAcquiredAt: r.last_acquired_at,
  }));
}

export function getEconomyState(): EconomyState {
  const sparksRaw = Number(getAppState(SPARKS_KEY) ?? '0');
  const pityRaw = Number(getAppState(PITY_KEY) ?? '0');
  let activeBoost: ActiveBoost | null = null;
  try {
    const raw = getAppState(BOOST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ActiveBoost;
      if (parsed && parsed.remainingQuestions > 0) activeBoost = parsed;
    }
  } catch {
    activeBoost = null;
  }

  return {
    sparks: Number.isFinite(sparksRaw) && sparksRaw > 0 ? Math.floor(sparksRaw) : 0,
    mPersistBps: getPersistBps(),
    dupePityCount: Number.isFinite(pityRaw) && pityRaw >= 0 ? Math.floor(pityRaw) : 0,
    activeBoost,
  };
}

export function getPersistedFlow(): Partial<PersistedFlowFields> {
  try {
    const raw = getAppState(FLOW_KEY);
    if (raw) return JSON.parse(raw) as Partial<PersistedFlowFields>;
  } catch {
    // ignore
  }
  return {};
}

export function savePersistedFlow(flow: PersistedFlowFields): void {
  setAppState(FLOW_KEY, JSON.stringify(flow));
}

export function getSkillStatsMap(): Map<SkillTag, SkillStat> {
  const db = initDatabase();
  const rows = db.getAllSync<{
    skill_tag: SkillTag;
    attempts_count: number;
    recent_results: string;
    recent_clean_ms: string;
    rolling_accuracy: number;
    rolling_clean_rate: number;
    median_ms: number;
    median_clean_ms: number;
    last_practiced_at: number;
    next_retest_at: number;
    retest_stage: number;
  }>('SELECT * FROM skill_stats');

  const map = new Map<SkillTag, SkillStat>();
  for (const r of rows) {
    let recent: RecentResult[] = [];
    let recentCleanMs: number[] = [];
    try { recent = JSON.parse(r.recent_results) as RecentResult[]; } catch { recent = []; }
    try { recentCleanMs = JSON.parse(r.recent_clean_ms) as number[]; } catch { recentCleanMs = []; }
    map.set(r.skill_tag, {
      skillTag: r.skill_tag,
      attemptsCount: r.attempts_count,
      recentResults: recent,
      recentCleanMs,
      rollingAccuracy: r.rolling_accuracy,
      rollingCleanRate: r.rolling_clean_rate,
      medianMs: r.median_ms,
      medianCleanMs: r.median_clean_ms,
      lastPracticedAt: r.last_practiced_at,
      nextRetestAt: r.next_retest_at ?? 0,
      retestStage: r.retest_stage ?? 0,
    });
  }
  return map;
}

export function getSolvedTodayCount(): number {
  const db = initDatabase();
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const startOfDay = d.getTime();
  const row = db.getFirstSync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM attempts WHERE timestamp >= ? AND is_correct = 1',
    [startOfDay]
  );
  return row?.cnt ?? 0;
}

/**
 * Atomically records an attempt, updates skill_stats (including clean latency ring buffer
 * and expanding cross-session retest schedule), fact_matrix, sparks, activeBoost countdown,
 * and persisted flow state in ONE SQLite transaction.
 */
export function recordEndlessAttemptAtomic(params: {
  attempt: AttemptRecord;
  factPair: [number, number] | null;
  sparksDelta: number;
  consumeBoost: boolean;
  flow: PersistedFlowFields;
}): EconomyState {
  const db = initDatabase();
  const { attempt, factPair, sparksDelta, consumeBoost, flow } = params;
  const normPair = factPair ? normalizeFactPair(factPair[0], factPair[1]) : null;
  const sessionId = `endless_${toLocalDateKey(attempt.timestamp)}`;

  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO attempts (
        session_id, timestamp, mode, operation, prompt, expected_answer, expected_text,
        user_answer, is_correct, band, ratio_error, score_points, response_ms,
        first_try_clean, peeked_audio, input_mode, is_timed, skill_tags, strategy_id
      ) VALUES (?, ?, 'endless', ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, 0, ?, 0, ?, ?)`,
      [
        sessionId,
        attempt.timestamp,
        attempt.operation,
        attempt.prompt,
        attempt.expectedAnswer,
        attempt.expectedText,
        attempt.userAnswer,
        attempt.isCorrect ? 1 : 0,
        attempt.flowKind,
        attempt.sparksEarned,
        Math.round(attempt.responseMs),
        attempt.firstTryClean ? 1 : 0,
        attempt.inputMode,
        JSON.stringify(attempt.skillTags),
        attempt.strategyId ?? null,
      ]
    );

    const isAfk = attempt.rawResponseMs > Math.max(8000, attempt.targetMs * 2.5);

    for (const tag of attempt.skillTags) {
      const existing = db.getFirstSync<{
        attempts_count: number;
        recent_results: string;
        recent_clean_ms: string;
        retest_stage: number;
        next_retest_at: number;
      }>(
        'SELECT attempts_count, recent_results, recent_clean_ms, retest_stage, next_retest_at FROM skill_stats WHERE skill_tag = ?',
        [tag]
      );

      let recent: RecentResult[] = [];
      let cleanMs: number[] = [];
      try { if (existing?.recent_results) recent = JSON.parse(existing.recent_results) as RecentResult[]; } catch { recent = []; }
      try { if (existing?.recent_clean_ms) cleanMs = JSON.parse(existing.recent_clean_ms) as number[]; } catch { cleanMs = []; }

      recent.push({
        ok: attempt.isCorrect,
        ms: Math.round(attempt.responseMs),
        clean: attempt.firstTryClean,
      });
      if (recent.length > 20) recent = recent.slice(recent.length - 20);

      // Audit patch: ONLY clean, non-AFK solves enter the latency calibration ring buffer
      if (attempt.isCorrect && attempt.firstTryClean && !isAfk) {
        cleanMs.push(Math.round(attempt.responseMs));
        if (cleanMs.length > 15) cleanMs = cleanMs.slice(cleanMs.length - 15);
      }

      const newCount = (existing?.attempts_count ?? 0) + 1;
      const rollingAcc = recent.filter((r) => r.ok).length / recent.length;
      const rollingClean = recent.filter((r) => r.clean).length / recent.length;
      const medianMs = computeMedian(recent.map((r) => r.ms));
      const medianCleanMs = cleanMs.length > 0 ? computeMedian(cleanMs) : 0;

      // Expanding cross-session retest schedule: 24h -> 3d -> 7d
      let retestStage = existing?.retest_stage ?? 0;
      let nextRetestAt = existing?.next_retest_at ?? 0;
      if (!attempt.isCorrect) {
        retestStage = 1;
        nextRetestAt = computeNextRetestAt(1, attempt.timestamp);
      } else if (nextRetestAt > 0 && attempt.timestamp >= nextRetestAt) {
        if (retestStage >= 3) {
          retestStage = 0;
          nextRetestAt = 0;
        } else {
          retestStage += 1;
          nextRetestAt = computeNextRetestAt(retestStage, attempt.timestamp);
        }
      }

      db.runSync(
        `INSERT INTO skill_stats (
          skill_tag, attempts_count, recent_results, recent_clean_ms,
          rolling_accuracy, rolling_clean_rate, median_ms, median_clean_ms,
          timed_unlocked, last_practiced_at, next_retest_at, retest_stage
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
        ON CONFLICT(skill_tag) DO UPDATE SET
          attempts_count = excluded.attempts_count,
          recent_results = excluded.recent_results,
          recent_clean_ms = excluded.recent_clean_ms,
          rolling_accuracy = excluded.rolling_accuracy,
          rolling_clean_rate = excluded.rolling_clean_rate,
          median_ms = excluded.median_ms,
          median_clean_ms = excluded.median_clean_ms,
          last_practiced_at = excluded.last_practiced_at,
          next_retest_at = excluded.next_retest_at,
          retest_stage = excluded.retest_stage`,
        [
          tag,
          newCount,
          JSON.stringify(recent),
          JSON.stringify(cleanMs),
          rollingAcc,
          rollingClean,
          medianMs,
          medianCleanMs,
          attempt.timestamp,
          nextRetestAt,
          retestStage,
        ]
      );
    }

    if (normPair) {
      const [a, b] = normPair;
      const existing = db.getFirstSync<{
        attempts_count: number;
        recent_ms: string;
        recent_ok: string;
      }>('SELECT attempts_count, recent_ms, recent_ok FROM fact_matrix WHERE a = ? AND b = ?', [a, b]);

      let recentMs: number[] = [];
      let recentOk: number[] = [];
      try { if (existing?.recent_ms) recentMs = JSON.parse(existing.recent_ms) as number[]; } catch { recentMs = []; }
      try { if (existing?.recent_ok) recentOk = JSON.parse(existing.recent_ok) as number[]; } catch { recentOk = []; }

      recentMs.push(Math.round(attempt.responseMs));
      recentOk.push(attempt.isCorrect ? 1 : 0);
      if (recentMs.length > 10) recentMs = recentMs.slice(recentMs.length - 10);
      if (recentOk.length > 10) recentOk = recentOk.slice(recentOk.length - 10);

      const newCount = (existing?.attempts_count ?? 0) + 1;
      const med = computeMedian(recentMs);
      const acc = recentOk.reduce((s, v) => s + v, 0) / recentOk.length;

      db.runSync(
        `INSERT INTO fact_matrix (
          a, b, attempts_count, recent_ms, recent_ok, median_ms, accuracy, last_practiced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(a, b) DO UPDATE SET
          attempts_count = excluded.attempts_count,
          recent_ms = excluded.recent_ms,
          recent_ok = excluded.recent_ok,
          median_ms = excluded.median_ms,
          accuracy = excluded.accuracy,
          last_practiced_at = excluded.last_practiced_at`,
        [a, b, newCount, JSON.stringify(recentMs), JSON.stringify(recentOk), med, acc, attempt.timestamp]
      );
    }

    // Update Sparks
    const sRow = db.getFirstSync<{ value: string }>('SELECT value FROM app_state WHERE key = ?', [SPARKS_KEY]);
    const nextSparks = Math.max(0, (sRow ? Number(sRow.value) || 0 : 0) + sparksDelta);
    db.runSync(
      'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [SPARKS_KEY, String(Math.floor(nextSparks))]
    );

    // Decrement question-count ActiveBoost
    if (consumeBoost) {
      const bRow = db.getFirstSync<{ value: string }>('SELECT value FROM app_state WHERE key = ?', [BOOST_KEY]);
      if (bRow?.value) {
        try {
          const nextBoost = consumeBoostQuestion(JSON.parse(bRow.value) as ActiveBoost);
          if (nextBoost) {
            db.runSync(
              'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
              [BOOST_KEY, JSON.stringify(nextBoost)]
            );
          } else {
            db.runSync('DELETE FROM app_state WHERE key = ?', [BOOST_KEY]);
          }
        } catch {
          db.runSync('DELETE FROM app_state WHERE key = ?', [BOOST_KEY]);
        }
      }
    }

    // Persist surge_pct, golden_prd_n, m_run_idx across launches
    db.runSync(
      'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [FLOW_KEY, JSON.stringify(flow)]
    );

    bumpLocalProgressRevSync(db);
  });

  return getEconomyState();
}

export interface OpenCapsuleResponse {
  ok: boolean;
  cost: number;
  roll: ReturnType<typeof rollCapsule> | null;
  economy: EconomyState;
}

/**
 * Atomic, idempotent Capsule opening guarded by txn_ledger + conditional Sparks check.
 * Eliminates double-tap race conditions completely.
 */
export function openCapsuleAtomic(
  idempotencyKey: string,
  allCardIds: string[],
  rng: () => number = Math.random
): OpenCapsuleResponse {
  const db = initDatabase();
  const nowMs = Date.now();
  let resultRoll: ReturnType<typeof rollCapsule> | null = null;
  let chargedCost = 0;
  let ok = false;

  db.withTransactionSync(() => {
    const dup = db.getFirstSync<{ idempotency_key: string }>(
      'SELECT idempotency_key FROM txn_ledger WHERE idempotency_key = ?',
      [idempotencyKey]
    );
    if (dup) return;

    const bpsRow = db.getFirstSync<{ bonus: number | null }>(
      `SELECT SUM(CASE highest_tier WHEN 1 THEN 5 WHEN 2 THEN 12 WHEN 3 THEN 25 ELSE 0 END) AS bonus
       FROM collectibles_owned`
    );
    const mPersistBps = BASE_PERSIST_BPS + (bpsRow?.bonus ?? 0);
    const cost = computeCapsuleCost(mPersistBps);
    chargedCost = cost;

    const sRow = db.getFirstSync<{ value: string }>('SELECT value FROM app_state WHERE key = ?', [SPARKS_KEY]);
    const currentSparks = sRow ? Math.floor(Number(sRow.value) || 0) : 0;
    if (currentSparks < cost) return;

    // Atomic conditional debit
    const debitRes = db.runSync(
      'UPDATE app_state SET value = ? WHERE key = ? AND CAST(value AS INTEGER) >= ?',
      [String(currentSparks - cost), SPARKS_KEY, cost]
    );
    if (debitRes.changes === 0) return;

    // Record idempotency ledger entry
    db.runSync(
      'INSERT INTO txn_ledger (idempotency_key, kind, delta_sparks, created_at) VALUES (?, ?, ?, ?)',
      [idempotencyKey, 'capsule_open', -cost, nowMs]
    );

    const ownedRows = db.getAllSync<{
      card_id: string;
      highest_tier: number;
      count_plain: number;
      count_silver: number;
      count_gold: number;
      first_acquired_at: number;
      last_acquired_at: number;
    }>('SELECT * FROM collectibles_owned');
    const ownedMap = new Map<string, OwnedCollectible>(
      ownedRows.map((r) => [
        r.card_id,
        {
          cardId: r.card_id,
          highestTier: r.highest_tier as CollectibleTier,
          countPlain: r.count_plain,
          countSilver: r.count_silver,
          countGold: r.count_gold,
          firstAcquiredAt: r.first_acquired_at,
          lastAcquiredAt: r.last_acquired_at,
        },
      ])
    );

    const pRow = db.getFirstSync<{ value: string }>('SELECT value FROM app_state WHERE key = ?', [PITY_KEY]);
    const dupePityCount = pRow ? Math.floor(Number(pRow.value) || 0) : 0;

    let activeBoost: ActiveBoost | null = null;
    const bRow = db.getFirstSync<{ value: string }>('SELECT value FROM app_state WHERE key = ?', [BOOST_KEY]);
    if (bRow?.value) {
      try { activeBoost = JSON.parse(bRow.value) as ActiveBoost; } catch { activeBoost = null; }
    }

    resultRoll = rollCapsule({
      allCardIds,
      ownedMap,
      dupePityCount,
      activeBoost,
      rng,
      nowMs,
    });

    for (const c of resultRoll.updatedCards) {
      db.runSync(
        `INSERT INTO collectibles_owned (
          card_id, highest_tier, count_plain, count_silver, count_gold,
          first_acquired_at, last_acquired_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(card_id) DO UPDATE SET
          highest_tier = excluded.highest_tier,
          count_plain = excluded.count_plain,
          count_silver = excluded.count_silver,
          count_gold = excluded.count_gold,
          last_acquired_at = excluded.last_acquired_at`,
        [
          c.cardId,
          c.highestTier,
          c.countPlain,
          c.countSilver,
          c.countGold,
          c.firstAcquiredAt,
          c.lastAcquiredAt,
        ]
      );
    }

    db.runSync(
      'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [PITY_KEY, String(resultRoll.nextDupePityCount)]
    );

    if (resultRoll.nextActiveBoost) {
      db.runSync(
        'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [BOOST_KEY, JSON.stringify(resultRoll.nextActiveBoost)]
      );
    }

    bumpLocalProgressRevSync(db);
    ok = true;
  });

  return {
    ok,
    cost: chargedCost,
    roll: resultRoll,
    economy: getEconomyState(),
  };
}

/**
 * Full Reset Progress flush (DB tables + economy/flow keys; caller flushes in-memory FlowDirector).
 */
export function resetAllProgress(): void {
  const db = initDatabase();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM attempts');
    db.runSync('DELETE FROM skill_stats');
    db.runSync('DELETE FROM fact_matrix');
    db.runSync('DELETE FROM collectibles_owned');
    db.runSync('DELETE FROM txn_ledger');
    db.runSync('DELETE FROM app_state WHERE key IN (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
      SPARKS_KEY,
      PITY_KEY,
      BOOST_KEY,
      FLOW_KEY,
      LOCAL_REV_KEY,
      CLOUD_SYNCED_REV_KEY,
      CLOUD_SYNCED_AT_KEY,
      CLOUD_RESTORED_ATTEMPTS_KEY,
      CLOUD_RESTORED_CORRECT_KEY,
    ]);
  });
}

export function getLocalProgressRev(): number {
  const raw = Number(getAppState(LOCAL_REV_KEY) ?? '0');
  return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
}

export function getCloudSyncMeta(): { lastSyncedRev: number; lastSyncedAt: number | null } {
  const revRaw = Number(getAppState(CLOUD_SYNCED_REV_KEY) ?? '0');
  const atRaw = Number(getAppState(CLOUD_SYNCED_AT_KEY) ?? '0');
  return {
    lastSyncedRev: Number.isFinite(revRaw) && revRaw >= 0 ? Math.floor(revRaw) : 0,
    lastSyncedAt: Number.isFinite(atRaw) && atRaw > 0 ? Math.floor(atRaw) : null,
  };
}

export function markCloudSynced(rev: number, syncedAt: number): void {
  const db = initDatabase();
  db.withTransactionSync(() => {
    db.runSync(
      'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [CLOUD_SYNCED_REV_KEY, String(Math.floor(rev))]
    );
    db.runSync(
      'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [CLOUD_SYNCED_AT_KEY, String(Math.floor(syncedAt))]
    );
  });
}

export function getLocalSaveSummary(): CloudSaveSummary {
  const db = initDatabase();
  const econ = getEconomyState();
  const colRow = db.getFirstSync<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM collectibles_owned');
  const attRow = db.getFirstSync<{ total: number; ok: number | null }>(
    'SELECT COUNT(*) AS total, SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) AS ok FROM attempts'
  );
  const restoredAtt = Math.floor(Number(getAppState(CLOUD_RESTORED_ATTEMPTS_KEY) ?? '0') || 0);
  const restoredOk = Math.floor(Number(getAppState(CLOUD_RESTORED_CORRECT_KEY) ?? '0') || 0);

  return {
    sparks: econ.sparks,
    collectiblesOwned: colRow?.cnt ?? 0,
    mPersistBps: econ.mPersistBps,
    totalAttempts: restoredAtt + (attRow?.total ?? 0),
    totalCorrect: restoredOk + (attRow?.ok ?? 0),
  };
}

export function exportCloudSnapshot(appVersion: string): CloudSaveSnapshot {
  const db = initDatabase();
  const econ = getEconomyState();
  const flowRaw = getPersistedFlow();
  const flow: PersistedFlowFields = {
    surgePct: flowRaw.surgePct ?? 0,
    goldenPrdN: flowRaw.goldenPrdN ?? 0,
    mRunIdx: flowRaw.mRunIdx ?? 0,
  };

  let preferences: CloudPreferences = {
    theme: 'obsidian',
    soundEnabled: true,
    hapticsEnabled: true,
  };
  try {
    const raw = getAppState(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CloudPreferences>;
      preferences = {
        theme:
          parsed.theme === 'obsidian' || parsed.theme === 'light' || parsed.theme === 'monochrome'
            ? parsed.theme
            : 'obsidian',
        soundEnabled: parsed.soundEnabled ?? true,
        hapticsEnabled: parsed.hapticsEnabled ?? true,
      };
    }
  } catch {
    // keep defaults
  }

  const collectibles = getOwnedCollectibles();
  const skillStats = Array.from(getSkillStatsMap().values());

  const factRows = db.getAllSync<{
    a: number;
    b: number;
    attempts_count: number;
    recent_ms: string;
    recent_ok: string;
    median_ms: number;
    accuracy: number;
    last_practiced_at: number;
  }>('SELECT * FROM fact_matrix');
  const factMatrix: FactMatrixSnapshotRow[] = factRows.map((r) => {
    let recentMs: number[] = [];
    let recentOk: number[] = [];
    try { recentMs = JSON.parse(r.recent_ms) as number[]; } catch { recentMs = []; }
    try { recentOk = JSON.parse(r.recent_ok) as number[]; } catch { recentOk = []; }
    return {
      a: r.a,
      b: r.b,
      attemptsCount: r.attempts_count,
      recentMs,
      recentOk,
      medianMs: r.median_ms,
      accuracy: r.accuracy,
      lastPracticedAt: r.last_practiced_at,
    };
  });

  const summary = getLocalSaveSummary();

  return {
    schemaVersion: 1,
    appVersion,
    savedAt: Date.now(),
    summary,
    economy: {
      sparks: econ.sparks,
      dupePityCount: econ.dupePityCount,
      activeBoost: econ.activeBoost,
    },
    flow,
    preferences,
    collectibles,
    skillStats,
    factMatrix,
  };
}

/**
 * Atomically replaces local progress with a validated CloudSaveSnapshot.
 * Aligns local_progress_rev == cloud_last_synced_rev so restore doesn't trigger an immediate re-upload.
 */
export function restoreCloudSnapshotAtomic(snapshot: CloudSaveSnapshot): void {
  const db = initDatabase();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM attempts');
    db.runSync('DELETE FROM txn_ledger');
    db.runSync('DELETE FROM skill_stats');
    db.runSync('DELETE FROM fact_matrix');
    db.runSync('DELETE FROM collectibles_owned');

    for (const c of snapshot.collectibles) {
      db.runSync(
        `INSERT INTO collectibles_owned (
          card_id, highest_tier, count_plain, count_silver, count_gold,
          first_acquired_at, last_acquired_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          c.cardId,
          c.highestTier,
          c.countPlain,
          c.countSilver,
          c.countGold,
          c.firstAcquiredAt,
          c.lastAcquiredAt,
        ]
      );
    }

    for (const s of snapshot.skillStats) {
      db.runSync(
        `INSERT INTO skill_stats (
          skill_tag, attempts_count, recent_results, recent_clean_ms,
          rolling_accuracy, rolling_clean_rate, median_ms, median_clean_ms,
          timed_unlocked, last_practiced_at, next_retest_at, retest_stage
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        [
          s.skillTag,
          s.attemptsCount,
          JSON.stringify(s.recentResults),
          JSON.stringify(s.recentCleanMs),
          s.rollingAccuracy,
          s.rollingCleanRate,
          s.medianMs,
          s.medianCleanMs,
          s.lastPracticedAt,
          s.nextRetestAt,
          s.retestStage,
        ]
      );
    }

    for (const f of snapshot.factMatrix) {
      db.runSync(
        `INSERT INTO fact_matrix (
          a, b, attempts_count, recent_ms, recent_ok, median_ms, accuracy, last_practiced_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          f.a,
          f.b,
          f.attemptsCount,
          JSON.stringify(f.recentMs),
          JSON.stringify(f.recentOk),
          f.medianMs,
          f.accuracy,
          f.lastPracticedAt,
        ]
      );
    }

    const upsert = (k: string, v: string) =>
      db.runSync(
        'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [k, v]
      );

    upsert(SPARKS_KEY, String(snapshot.economy.sparks));
    upsert(PITY_KEY, String(snapshot.economy.dupePityCount));
    if (snapshot.economy.activeBoost && snapshot.economy.activeBoost.remainingQuestions > 0) {
      upsert(BOOST_KEY, JSON.stringify(snapshot.economy.activeBoost));
    } else {
      db.runSync('DELETE FROM app_state WHERE key = ?', [BOOST_KEY]);
    }
    upsert(FLOW_KEY, JSON.stringify(snapshot.flow));
    upsert(PREFS_KEY, JSON.stringify(snapshot.preferences));
    upsert(CLOUD_RESTORED_ATTEMPTS_KEY, String(snapshot.summary.totalAttempts));
    upsert(CLOUD_RESTORED_CORRECT_KEY, String(snapshot.summary.totalCorrect));

    const syncedRev = Math.max(1, getLocalProgressRevSync(db));
    upsert(LOCAL_REV_KEY, String(syncedRev));
    upsert(CLOUD_SYNCED_REV_KEY, String(syncedRev));
    upsert(CLOUD_SYNCED_AT_KEY, String(snapshot.savedAt));
  });
}

function getLocalProgressRevSync(db: ReturnType<typeof initDatabase>): number {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM app_state WHERE key = ?', [LOCAL_REV_KEY]);
  return row ? Math.floor(Number(row.value) || 0) : 0;
}
