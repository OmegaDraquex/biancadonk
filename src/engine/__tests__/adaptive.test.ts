import { describe, expect, it } from 'vitest';
import {
  ALL_SKILL_TAGS,
  SKILL_TIERS,
  classifyFactBand,
  computeAfkCapMs,
  computeDynamicTargetMs,
  computeMedian,
  getUnlockedMaxTier,
  isTierMastered,
  normalizeFactPair,
  selectAdaptiveTag,
} from '../adaptive';
import { createRng } from '../generator';
import type { SkillStat, SkillTag } from '../types';

function makeStat(tag: SkillTag, overrides: Partial<SkillStat> = {}): SkillStat {
  return {
    skillTag: tag,
    attemptsCount: 6,
    recentResults: [],
    recentCleanMs: [1800, 1800, 1800, 1800, 1800],
    rollingAccuracy: 0.9,
    rollingCleanRate: 0.9,
    medianMs: 1800,
    medianCleanMs: 1800,
    lastPracticedAt: Date.now(),
    nextRetestAt: 0,
    retestStage: 0,
    ...overrides,
  };
}

describe('adaptive engine v2', () => {
  it('stays strictly inside Tier 1 on cold start and after only 1 attempt per tag', () => {
    const rng = createRng(42);
    const empty = new Map<SkillTag, SkillStat>();
    for (let i = 0; i < 40; i++) {
      const sel = selectAdaptiveTag(empty, rng);
      expect(sel.tier).toBe(1);
    }

    const partial = new Map<SkillTag, SkillStat>();
    for (const tag of ALL_SKILL_TAGS.filter((t) => SKILL_TIERS[t] === 1)) {
      partial.set(tag, makeStat(tag, { attemptsCount: 1, rollingAccuracy: 1.0 }));
    }
    expect(getUnlockedMaxTier(partial)).toBe(1);
  });

  it('unlocks Tier 2 when all Tier 1 tags meet >=5 attempts, >=85% acc, and <=2.2x priorMs', () => {
    const map = new Map<SkillTag, SkillStat>();
    for (const tag of ALL_SKILL_TAGS.filter((t) => SKILL_TIERS[t] === 1)) {
      map.set(tag, makeStat(tag, { attemptsCount: 5, rollingAccuracy: 0.88, medianCleanMs: 2600 }));
    }
    expect(isTierMastered(1, map)).toBe(true);
    expect(getUnlockedMaxTier(map)).toBe(2);
  });

  it('allows Slow Cautious Beginners at 92% accuracy and ~2.3x priorMs to unlock Tier 2', () => {
    const map = new Map<SkillTag, SkillStat>();
    for (const tag of ALL_SKILL_TAGS.filter((t) => SKILL_TIERS[t] === 1)) {
      map.set(tag, makeStat(tag, { attemptsCount: 6, rollingAccuracy: 0.92, medianCleanMs: 3600 }));
    }
    expect(isTierMastered(1, map)).toBe(true);
  });

  it('clamps dynamic targetMs strictly to [0.75x, 1.35x] priorMs', () => {
    const prior = 2000;
    const ultraFast = makeStat('mul_fact_hard', { recentCleanMs: new Array(15).fill(500), medianCleanMs: 500 });
    expect(computeDynamicTargetMs(prior, ultraFast)).toBe(1500);

    const sandbagged = makeStat('mul_fact_hard', { recentCleanMs: new Array(15).fill(9000), medianCleanMs: 9000 });
    expect(computeDynamicTargetMs(prior, sandbagged)).toBe(2700);
  });

  it('tightens AFK cap to max(8000, priorMs * 2.5)', () => {
    expect(computeAfkCapMs(1600)).toBe(8000);
    expect(computeAfkCapMs(6000)).toBe(15000);
  });

  it('normalizes commutative 2-12 fact pairs and median calculation', () => {
    expect(normalizeFactPair(8, 7)).toEqual([7, 8]);
    expect(normalizeFactPair(1, 7)).toBeNull();
    expect(computeMedian([3000, 1000, 2000])).toBe(2000);
    expect(classifyFactBand(undefined)).toBe('unseen');
  });
});
