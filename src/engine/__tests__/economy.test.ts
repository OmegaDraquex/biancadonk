import { describe, expect, it } from 'vitest';
import {
  DUPE_PITY_THRESHOLD,
  MAX_BOOST_BONUS,
  MAX_BOOST_QUESTIONS,
  computeCapsuleCost,
  computePersistBps,
  computeSparksEarned,
  formatCompactSparks,
  formatMultiplierFromBps,
  rollCapsule,
  stackBoost,
} from '../economy';
import { createRng } from '../generator';
import type { OwnedCollectible } from '../types';

describe('economy v2 (basis points, 1-currency, 5-dupe auto-pity)', () => {
  it('computes integer basis-point M_persist with zero float drift', () => {
    const owned: OwnedCollectible[] = [
      { cardId: 'a', highestTier: 1, countPlain: 1, countSilver: 0, countGold: 0, firstAcquiredAt: 1, lastAcquiredAt: 1 },
      { cardId: 'b', highestTier: 2, countPlain: 0, countSilver: 1, countGold: 0, firstAcquiredAt: 1, lastAcquiredAt: 1 },
      { cardId: 'c', highestTier: 3, countPlain: 0, countSilver: 0, countGold: 1, firstAcquiredAt: 1, lastAcquiredAt: 1 },
    ];
    expect(computePersistBps(owned)).toBe(142); // 100 + 5 + 12 + 25
    expect(formatMultiplierFromBps(142)).toBe('1.42×');
  });

  it('scales CapsuleCost sublinearly: roundTo100(3000 * (1 + 0.45 * (M - 1)))', () => {
    expect(computeCapsuleCost(100)).toBe(3000);
    expect(computeCapsuleCost(200)).toBe(4400);
    expect(computeCapsuleCost(300)).toBe(5700);
    expect(computeCapsuleCost(1100)).toBe(16500);
  });

  it('formats HUD Sparks compactly only at >= 100,000 using floor', () => {
    expect(formatCompactSparks(3458)).toBe('3,458');
    expect(formatCompactSparks(99999)).toBe('99,999');
    expect(formatCompactSparks(100000)).toBe('100.0K');
    expect(formatCompactSparks(999999)).toBe('999.9K');
  });

  it('auto-stacks question-count boosts capped at +2.0x and 30 Qs', () => {
    const stacked = stackBoost(
      { bonus: 0.5, remainingQuestions: 18 },
      { bonus: 2.5, remainingQuestions: 20 }
    );
    expect(stacked.bonus).toBe(MAX_BOOST_BONUS);
    expect(stacked.remainingQuestions).toBe(MAX_BOOST_QUESTIONS);
  });

  it('caps combined M_card * (1 + boostBonus) <= 6.0x', () => {
    const earned = computeSparksEarned({
      tier: 4,
      isCorrect: true,
      isFast: true,
      mPersistBps: 100,
      mRun: 1.0,
      activeBoost: { bonus: 2.0, remainingQuestions: 10 },
      cardMult: 3, // raw 3 * 3 = 9 -> capped at 6!
    });
    // 80 * 1.35 * 1 * 1 * 6 = 648
    expect(earned).toBe(648);
  });

  it('triggers 5-dupe auto-upgrade pity promoting lowest-tier < Gold card by +1 tier', () => {
    const ownedMap = new Map<string, OwnedCollectible>([
      [
        'card_1',
        { cardId: 'card_1', highestTier: 1, countPlain: 1, countSilver: 0, countGold: 0, firstAcquiredAt: 100, lastAcquiredAt: 100 },
      ],
    ]);
    // Force roll to pick 'card_1' and tier 1 (Plain dupe)
    const fakeRng = () => 0.1;
    const res = rollCapsule({
      allCardIds: ['card_1'],
      ownedMap,
      dupePityCount: DUPE_PITY_THRESHOLD - 1,
      activeBoost: null,
      rng: fakeRng,
      nowMs: 500,
    });
    expect(res.isDuplicate).toBe(true);
    expect(res.pityUpgrade).toEqual({
      cardId: 'card_1',
      fromTier: 1,
      toTier: 2,
    });
    expect(res.nextDupePityCount).toBe(0);
    expect(res.nextMPersistBps).toBe(112);
    expect(res.nextActiveBoost?.remainingQuestions).toBe(15);
  });

  it('handles full Monte Carlo 40-card roll safely without NaN', () => {
    const rng = createRng(42);
    const ids = Array.from({ length: 40 }, (_, i) => `c${i}`);
    let owned = new Map<string, OwnedCollectible>();
    let pity = 0;
    let boost = null;
    for (let i = 0; i < 200; i++) {
      const r = rollCapsule({ allCardIds: ids, ownedMap: owned, dupePityCount: pity, activeBoost: boost, rng });
      for (const u of r.updatedCards) owned.set(u.cardId, u);
      pity = r.nextDupePityCount;
      boost = r.nextActiveBoost;
    }
    expect(computePersistBps(owned.values())).toBeGreaterThan(100);
  });
});
