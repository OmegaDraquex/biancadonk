import {
  computeMedian,
  computeNextRetestAt,
  normalizeFactPair,
} from '@/engine/adaptive';
import {
  BASE_PERSIST_BPS,
  TIER_BPS_BONUS,
  computeCapsuleCost,
  consumeBoostQuestion,
  rollCapsule,
} from '@/engine/economy';
import type { PersistedFlowFields } from '@/engine/flowDirector';
import type {
  ActiveBoost,
  AttemptRecord,
  EconomyState,
  OwnedCollectible,
  RecentResult,
  SkillStat,
  SkillTag,
} from '@/engine/types';

const STORE_KEY = 'bdonk_web_v2_store';
const SPARKS_KEY = 'econ_sparks';
const PITY_KEY = 'econ_dupe_pity';
const BOOST_KEY = 'econ_active_boost';
const FLOW_KEY = 'flow_persisted_v2';
const MAX_LEDGER_KEYS = 500;
const MAX_ATTEMPT_TIMESTAMPS = 500;

interface FactRow {
  a: number;
  b: number;
  attemptsCount: number;
  recentMs: number[];
  recentOk: number[];
  medianMs: number;
  accuracy: number;
  lastPracticedAt: number;
}

interface WebStore {
  version: 2;
  appState: Record<string, string>;
  skillStats: Record<string, SkillStat>;
  factMatrix: Record<string, FactRow>;
  collectibles: Record<string, OwnedCollectible>;
  txnLedger: string[];
  solvedTimestamps: number[];
}

function createEmptyStore(): WebStore {
  return {
    version: 2,
    appState: {},
    skillStats: {},
    factMatrix: {},
    collectibles: {},
    txnLedger: [],
    solvedTimestamps: [],
  };
}

let memoryStore: WebStore | null = null;

function canUseLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function loadStore(): WebStore {
  if (memoryStore) return memoryStore;
  if (canUseLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WebStore>;
        if (parsed && parsed.version === 2) {
          memoryStore = {
            version: 2,
            appState: parsed.appState ?? {},
            skillStats: parsed.skillStats ?? {},
            factMatrix: parsed.factMatrix ?? {},
            collectibles: parsed.collectibles ?? {},
            txnLedger: Array.isArray(parsed.txnLedger) ? parsed.txnLedger : [],
            solvedTimestamps: Array.isArray(parsed.solvedTimestamps) ? parsed.solvedTimestamps : [],
          };
          return memoryStore;
        }
      }
    } catch {
      // fall through to fresh store
    }
  }
  memoryStore = createEmptyStore();
  return memoryStore;
}

function persistStore(store: WebStore): void {
  memoryStore = store;
  if (!canUseLocalStorage()) return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // Private browsing or quota exceeded: stay safely alive in memory
  }
}

/** Test helper to clear in-memory cache across isolated test runs. */
export function __resetWebStoreCacheForTests(): void {
  memoryStore = null;
}

export function getAppState(key: string): string | null {
  return loadStore().appState[key] ?? null;
}

export function setAppState(key: string, value: string): void {
  const store = loadStore();
  store.appState[key] = value;
  persistStore(store);
}

export function getPersistBps(): number {
  const store = loadStore();
  let bonus = 0;
  for (const item of Object.values(store.collectibles)) {
    bonus += TIER_BPS_BONUS[item.highestTier] ?? 0;
  }
  return BASE_PERSIST_BPS + bonus;
}

export function getOwnedCollectibles(): OwnedCollectible[] {
  const store = loadStore();
  return Object.values(store.collectibles)
    .map((c) => ({ ...c }))
    .sort((a, b) => b.highestTier - a.highestTier || b.lastAcquiredAt - a.lastAcquiredAt);
}

export function getEconomyState(): EconomyState {
  const store = loadStore();
  const sparksRaw = Number(store.appState[SPARKS_KEY] ?? '0');
  const pityRaw = Number(store.appState[PITY_KEY] ?? '0');
  let activeBoost: ActiveBoost | null = null;
  try {
    const raw = store.appState[BOOST_KEY];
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
  const store = loadStore();
  const map = new Map<SkillTag, SkillStat>();
  for (const [k, v] of Object.entries(store.skillStats)) {
    map.set(k as SkillTag, {
      ...v,
      recentResults: [...(v.recentResults ?? [])],
      recentCleanMs: [...(v.recentCleanMs ?? [])],
    });
  }
  return map;
}

export function getSolvedTodayCount(): number {
  const store = loadStore();
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const startOfDay = d.getTime();
  return store.solvedTimestamps.filter((ts) => ts >= startOfDay).length;
}

export function recordEndlessAttemptAtomic(params: {
  attempt: AttemptRecord;
  factPair: [number, number] | null;
  sparksDelta: number;
  consumeBoost: boolean;
  flow: PersistedFlowFields;
}): EconomyState {
  const store = loadStore();
  const { attempt, factPair, sparksDelta, consumeBoost, flow } = params;

  if (attempt.isCorrect) {
    store.solvedTimestamps.push(attempt.timestamp);
    if (store.solvedTimestamps.length > MAX_ATTEMPT_TIMESTAMPS) {
      store.solvedTimestamps = store.solvedTimestamps.slice(-MAX_ATTEMPT_TIMESTAMPS);
    }
  }

  const isAfk = attempt.rawResponseMs > Math.max(8000, attempt.targetMs * 2.5);

  for (const tag of attempt.skillTags) {
    const existing = store.skillStats[tag];
    const recent: RecentResult[] = existing ? [...existing.recentResults] : [];
    const cleanMs: number[] = existing ? [...existing.recentCleanMs] : [];

    recent.push({
      ok: attempt.isCorrect,
      ms: Math.round(attempt.responseMs),
      clean: attempt.firstTryClean,
    });
    if (recent.length > 20) recent.splice(0, recent.length - 20);

    if (attempt.isCorrect && attempt.firstTryClean && !isAfk) {
      cleanMs.push(Math.round(attempt.responseMs));
      if (cleanMs.length > 15) cleanMs.splice(0, cleanMs.length - 15);
    }

    const newCount = (existing?.attemptsCount ?? 0) + 1;
    const rollingAcc = recent.filter((r) => r.ok).length / recent.length;
    const rollingClean = recent.filter((r) => r.clean).length / recent.length;
    const medianMs = computeMedian(recent.map((r) => r.ms));
    const medianCleanMs = cleanMs.length > 0 ? computeMedian(cleanMs) : 0;

    let retestStage = existing?.retestStage ?? 0;
    let nextRetestAt = existing?.nextRetestAt ?? 0;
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

    store.skillStats[tag] = {
      skillTag: tag,
      attemptsCount: newCount,
      recentResults: recent,
      recentCleanMs: cleanMs,
      rollingAccuracy: rollingAcc,
      rollingCleanRate: rollingClean,
      medianMs,
      medianCleanMs,
      lastPracticedAt: attempt.timestamp,
      nextRetestAt,
      retestStage,
    };
  }

  const normPair = factPair ? normalizeFactPair(factPair[0], factPair[1]) : null;
  if (normPair) {
    const [a, b] = normPair;
    const key = `${a}x${b}`;
    const prev = store.factMatrix[key];
    const recentMs = prev ? [...prev.recentMs] : [];
    const recentOk = prev ? [...prev.recentOk] : [];
    recentMs.push(Math.round(attempt.responseMs));
    recentOk.push(attempt.isCorrect ? 1 : 0);
    if (recentMs.length > 10) recentMs.splice(0, recentMs.length - 10);
    if (recentOk.length > 10) recentOk.splice(0, recentOk.length - 10);

    store.factMatrix[key] = {
      a,
      b,
      attemptsCount: (prev?.attemptsCount ?? 0) + 1,
      recentMs,
      recentOk,
      medianMs: computeMedian(recentMs),
      accuracy: recentOk.reduce((s, v) => s + v, 0) / recentOk.length,
      lastPracticedAt: attempt.timestamp,
    };
  }

  const curSparks = Number(store.appState[SPARKS_KEY] ?? '0') || 0;
  store.appState[SPARKS_KEY] = String(Math.floor(Math.max(0, curSparks + sparksDelta)));

  if (consumeBoost && store.appState[BOOST_KEY]) {
    try {
      const nextBoost = consumeBoostQuestion(JSON.parse(store.appState[BOOST_KEY]) as ActiveBoost);
      if (nextBoost) store.appState[BOOST_KEY] = JSON.stringify(nextBoost);
      else delete store.appState[BOOST_KEY];
    } catch {
      delete store.appState[BOOST_KEY];
    }
  }

  store.appState[FLOW_KEY] = JSON.stringify(flow);
  persistStore(store);
  return getEconomyState();
}

export interface OpenCapsuleResponse {
  ok: boolean;
  cost: number;
  roll: ReturnType<typeof rollCapsule> | null;
  economy: EconomyState;
}

export function openCapsuleAtomic(
  idempotencyKey: string,
  allCardIds: string[],
  rng: () => number = Math.random
): OpenCapsuleResponse {
  const store = loadStore();
  const nowMs = Date.now();

  if (store.txnLedger.includes(idempotencyKey)) {
    return { ok: false, cost: 0, roll: null, economy: getEconomyState() };
  }

  const mPersistBps = getPersistBps();
  const cost = computeCapsuleCost(mPersistBps);
  const currentSparks = Math.floor(Number(store.appState[SPARKS_KEY] ?? '0') || 0);
  if (currentSparks < cost) {
    return { ok: false, cost, roll: null, economy: getEconomyState() };
  }

  store.appState[SPARKS_KEY] = String(currentSparks - cost);
  store.txnLedger.push(idempotencyKey);
  if (store.txnLedger.length > MAX_LEDGER_KEYS) {
    store.txnLedger = store.txnLedger.slice(-MAX_LEDGER_KEYS);
  }

  const ownedMap = new Map<string, OwnedCollectible>(
    Object.entries(store.collectibles).map(([k, v]) => [k, { ...v }])
  );

  const dupePityCount = Math.floor(Number(store.appState[PITY_KEY] ?? '0') || 0);
  let activeBoost: ActiveBoost | null = null;
  if (store.appState[BOOST_KEY]) {
    try { activeBoost = JSON.parse(store.appState[BOOST_KEY]) as ActiveBoost; } catch { activeBoost = null; }
  }

  const resultRoll = rollCapsule({
    allCardIds,
    ownedMap,
    dupePityCount,
    activeBoost,
    rng,
    nowMs,
  });

  for (const c of resultRoll.updatedCards) {
    store.collectibles[c.cardId] = c;
  }

  store.appState[PITY_KEY] = String(resultRoll.nextDupePityCount);
  if (resultRoll.nextActiveBoost) {
    store.appState[BOOST_KEY] = JSON.stringify(resultRoll.nextActiveBoost);
  }

  persistStore(store);
  return {
    ok: true,
    cost,
    roll: resultRoll,
    economy: getEconomyState(),
  };
}

export function resetAllProgress(): void {
  const store = loadStore();
  // Preserve user preferences stored under biancadonk_v2_prefs
  const prefs = store.appState['biancadonk_v2_prefs'];
  const next = createEmptyStore();
  if (prefs) next.appState['biancadonk_v2_prefs'] = prefs;
  persistStore(next);
}
