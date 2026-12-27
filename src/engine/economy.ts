import type {
  ActiveBoost,
  CollectibleTier,
  DifficultyTier,
  OwnedCollectible,
} from './types';

// Persistent multiplier basis points (100 bps = 1.00×) — eliminates IEEE-754 float drift
export const BASE_PERSIST_BPS = 100;
export const TIER_BPS_BONUS: Record<CollectibleTier, number> = {
  1: 5,  // Plain:  +0.05×
  2: 12, // Silver: +0.12×
  3: 25, // Gold:   +0.25×
};

// Single-currency direct Capsule pricing (no Spark Spin, no boost_inventory!)
export const BASE_CAPSULE_COST = 3000;
export const MAX_BOOST_BONUS = 2.0;
export const MAX_BOOST_QUESTIONS = 30;
export const MAX_COMBINED_CARD_BOOST_MULT = 6.0;
export const DUPE_PITY_THRESHOLD = 5;

export const BASE_SPARKS_BY_TIER: Record<DifficultyTier, number> = {
  1: 20,
  2: 35,
  3: 55,
  4: 80,
};

export const DUPE_BOOST_TABLE: Record<CollectibleTier, ActiveBoost> = {
  1: { bonus: 0.5, remainingQuestions: 15 }, // Plain dupe -> +0.5× for 15 Qs
  2: { bonus: 1.2, remainingQuestions: 20 }, // Silver dupe -> +1.2× for 20 Qs
  3: { bonus: 2.0, remainingQuestions: 25 }, // Gold dupe -> +2.0× for 25 Qs
};

export function computePersistBps(owned: Iterable<OwnedCollectible>): number {
  let bps = BASE_PERSIST_BPS;
  for (const item of owned) {
    if (item.highestTier === 1 || item.highestTier === 2 || item.highestTier === 3) {
      bps += TIER_BPS_BONUS[item.highestTier];
    }
  }
  return bps;
}

export function formatMultiplierFromBps(bps: number): string {
  return `${(bps / 100).toFixed(2)}×`;
}

export function computeCapsuleCost(mPersistBps: number): number {
  const m = Math.max(BASE_PERSIST_BPS, mPersistBps) / 100;
  const raw = BASE_CAPSULE_COST * (1 + 0.45 * (m - 1));
  return Math.max(100, Math.round(raw / 100) * 100);
}

/**
 * Compact HUD formatting: exact comma string below 100,000; floored K above (e.g. 999999 -> "999.9K").
 */
export function formatCompactSparks(sparks: number): string {
  const n = Math.max(0, Math.floor(sparks));
  if (n < 100_000) return n.toLocaleString('en-US');
  return `${(Math.floor(n / 100) / 10).toFixed(1)}K`;
}

/**
 * Auto-stacks a newly earned duplicate boost onto any active boost with zero inventory UI.
 * bonus = min(2.0, max(prev, new)), remainingQuestions = min(30, prev + new).
 */
export function stackBoost(
  current: ActiveBoost | null,
  incoming: ActiveBoost
): ActiveBoost {
  if (!current || current.remainingQuestions <= 0) {
    return {
      bonus: Math.min(MAX_BOOST_BONUS, incoming.bonus),
      remainingQuestions: Math.min(MAX_BOOST_QUESTIONS, incoming.remainingQuestions),
    };
  }
  return {
    bonus: Math.min(MAX_BOOST_BONUS, Math.max(current.bonus, incoming.bonus)),
    remainingQuestions: Math.min(
      MAX_BOOST_QUESTIONS,
      current.remainingQuestions + incoming.remainingQuestions
    ),
  };
}

export function consumeBoostQuestion(current: ActiveBoost | null): ActiveBoost | null {
  if (!current || current.remainingQuestions <= 0) return null;
  const next = current.remainingQuestions - 1;
  if (next <= 0) return null;
  return { bonus: current.bonus, remainingQuestions: next };
}

export function computeSparksEarned(params: {
  tier: DifficultyTier;
  isCorrect: boolean;
  isFast: boolean;
  mPersistBps: number;
  mRun: number;
  activeBoost: ActiveBoost | null;
  cardMult: number; // 1 = normal, 2 = BLITZ, 3 = Golden Card
}): number {
  if (!params.isCorrect) return 0;
  const base = BASE_SPARKS_BY_TIER[params.tier] ?? 20;
  const speedMult = params.isFast ? 1.35 : 1.0;
  const persistMult = Math.max(BASE_PERSIST_BPS, params.mPersistBps) / 100;
  const boostBonus =
    params.activeBoost && params.activeBoost.remainingQuestions > 0
      ? Math.min(MAX_BOOST_BONUS, params.activeBoost.bonus)
      : 0;
  // Cap M_card * (1 + boostBonus) <= 6.0 to prevent multiplicative runaway
  const cardAndBoost = Math.min(MAX_COMBINED_CARD_BOOST_MULT, params.cardMult * (1 + boostBonus));
  return Math.max(1, Math.round(base * speedMult * persistMult * params.mRun * cardAndBoost));
}

export function rollCollectibleTier(rng: () => number): CollectibleTier {
  const r = rng();
  if (r < 0.72) return 1; // 72% Plain
  if (r < 0.94) return 2; // 22% Silver
  return 3;               //  6% Gold
}

/**
 * Rolls 1 Capsule directly from the full card pool with 5-Dupe Auto-Upgrade Pity:
 * - New or higher tier -> adds/upgrades card & immediately lifts mPersistBps.
 * - Duplicate (rolledTier <= owned.highestTier) -> auto-stacks question-count boost
 *   AND increments dupePityCount.
 * - On the 5th duplicate, automatically promotes the lowest-tier owned card < Gold
 *   by +1 tier (Plain -> Silver -> Gold) and resets dupePityCount to 0.
 */
export function rollCapsule(params: {
  allCardIds: string[];
  ownedMap: Map<string, OwnedCollectible>;
  dupePityCount: number;
  activeBoost: ActiveBoost | null;
  rng: () => number;
  nowMs?: number;
}): {
  cardId: string;
  rolledTier: CollectibleTier;
  isNew: boolean;
  isTierUpgrade: boolean;
  isDuplicate: boolean;
  boostGranted: ActiveBoost | null;
  pityUpgrade: {
    cardId: string;
    fromTier: CollectibleTier;
    toTier: CollectibleTier;
  } | null;
  updatedCards: OwnedCollectible[];
  nextDupePityCount: number;
  nextActiveBoost: ActiveBoost | null;
  nextMPersistBps: number;
} {
  const { allCardIds, ownedMap, rng } = params;
  const nowMs = params.nowMs ?? Date.now();
  const cardId = allCardIds[Math.floor(rng() * allCardIds.length)];
  const rolledTier = rollCollectibleTier(rng);

  const nextMap = new Map<string, OwnedCollectible>();
  for (const [k, v] of ownedMap.entries()) {
    nextMap.set(k, { ...v });
  }

  const prev = nextMap.get(cardId);
  let isNew = false;
  let isTierUpgrade = false;
  let isDuplicate = false;
  let boostGranted: ActiveBoost | null = null;
  let nextActiveBoost = params.activeBoost;
  let nextDupePityCount = params.dupePityCount;

  const updatedCards: OwnedCollectible[] = [];

  if (!prev) {
    isNew = true;
    const created: OwnedCollectible = {
      cardId,
      highestTier: rolledTier,
      countPlain: rolledTier === 1 ? 1 : 0,
      countSilver: rolledTier === 2 ? 1 : 0,
      countGold: rolledTier === 3 ? 1 : 0,
      firstAcquiredAt: nowMs,
      lastAcquiredAt: nowMs,
    };
    nextMap.set(cardId, created);
    updatedCards.push(created);
  } else {
    const nextRow: OwnedCollectible = {
      ...prev,
      countPlain: prev.countPlain + (rolledTier === 1 ? 1 : 0),
      countSilver: prev.countSilver + (rolledTier === 2 ? 1 : 0),
      countGold: prev.countGold + (rolledTier === 3 ? 1 : 0),
      lastAcquiredAt: nowMs,
    };

    if (rolledTier > prev.highestTier) {
      isTierUpgrade = true;
      nextRow.highestTier = rolledTier;
    } else {
      isDuplicate = true;
      boostGranted = { ...DUPE_BOOST_TABLE[rolledTier] };
      nextActiveBoost = stackBoost(nextActiveBoost, boostGranted);
      nextDupePityCount += 1;
    }

    nextMap.set(cardId, nextRow);
    updatedCards.push(nextRow);
  }

  // 5-Dupe Auto-Upgrade Pity: promote lowest-tier owned card < Gold by +1 tier
  let pityUpgrade: {
    cardId: string;
    fromTier: CollectibleTier;
    toTier: CollectibleTier;
  } | null = null;

  if (nextDupePityCount >= DUPE_PITY_THRESHOLD) {
    const candidates = [...nextMap.values()]
      .filter((c) => c.highestTier < 3)
      .sort((a, b) => a.highestTier - b.highestTier || a.firstAcquiredAt - b.firstAcquiredAt);

    if (candidates.length > 0) {
      const target = candidates[0];
      const fromTier = target.highestTier;
      const toTier = (fromTier + 1) as CollectibleTier;
      const promoted: OwnedCollectible = {
        ...target,
        highestTier: toTier,
        countSilver: target.countSilver + (toTier === 2 ? 1 : 0),
        countGold: target.countGold + (toTier === 3 ? 1 : 0),
        lastAcquiredAt: nowMs,
      };
      nextMap.set(promoted.cardId, promoted);
      pityUpgrade = { cardId: promoted.cardId, fromTier, toTier };

      const existingIdx = updatedCards.findIndex((c) => c.cardId === promoted.cardId);
      if (existingIdx >= 0) updatedCards[existingIdx] = promoted;
      else updatedCards.push(promoted);
    }
    nextDupePityCount = 0;
  }

  const nextMPersistBps = computePersistBps(nextMap.values());

  return {
    cardId,
    rolledTier,
    isNew,
    isTierUpgrade,
    isDuplicate,
    boostGranted,
    pityUpgrade,
    updatedCards,
    nextDupePityCount,
    nextActiveBoost,
    nextMPersistBps,
  };
}
