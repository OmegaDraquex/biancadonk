import { describe, expect, it } from 'vitest';
import { ALL_SKILL_TAGS, SKILL_FAMILY, SKILL_TIERS } from '../adaptive';
import {
  FIRST_BLITZ_LENGTH,
  LATER_BLITZ_LENGTH,
  computeMissRunIdx,
  createInitialFlowState,
  goldenTriggerProbability,
  recordFlowOutcome,
  selectNextFlowPick,
} from '../flowDirector';
import { createRng } from '../generator';
import type { SkillStat, SkillTag } from '../types';

function makeMasteredMap(tags: SkillTag[]): Map<SkillTag, SkillStat> {
  const m = new Map<SkillTag, SkillStat>();
  for (const t of tags) {
    m.set(t, {
      skillTag: t,
      attemptsCount: 8,
      recentResults: [],
      recentCleanMs: [1800, 1800, 1800, 1800, 1800],
      rollingAccuracy: 0.92,
      rollingCleanRate: 0.9,
      medianMs: 1800,
      medianCleanMs: 1800,
      lastPracticedAt: Date.now() - 3600_000,
      nextRetestAt: 0,
      retestStage: 0,
    });
  }
  return m;
}

describe('flowDirector v2.6 (diversity filter, mastery comfort, Shepard loop)', () => {
  it('starts every cold launch with 2 warmup softballs', () => {
    const rng = createRng(42);
    const stats = new Map<SkillTag, SkillStat>();
    const s = createInitialFlowState();

    const p1 = selectNextFlowPick(s, stats, rng);
    expect(p1.kind).toBe('warmup');
    const p2 = selectNextFlowPick(p1.state, stats, rng);
    expect(p2.kind).toBe('warmup');
    const p3 = selectNextFlowPick(p2.state, stats, rng);
    expect(p3.kind).not.toBe('warmup');
  });

  it('enforces 3-Q tag cooldown and <=2 consecutive same-family picks across a 120-Q Couch run', () => {
    const rng = createRng(2026);
    const stats = makeMasteredMap(ALL_SKILL_TAGS.filter((t) => SKILL_TIERS[t] <= 2));
    let s = createInitialFlowState();
    const tags: SkillTag[] = [];
    const families: string[] = [];

    for (let i = 0; i < 120; i++) {
      const pick = selectNextFlowPick(s, stats, rng);
      tags.push(pick.tag);
      families.push(SKILL_FAMILY[pick.tag]);
      const out = recordFlowOutcome(pick.state, {
        tag: pick.tag,
        kind: pick.kind,
        isCorrect: i % 11 !== 0,
        isFast: i % 2 === 0,
        firstTryClean: i % 11 !== 0,
      });
      s = out.state;
    }

    for (let i = 3; i < tags.length; i++) {
      expect(tags[i], `tag repeated within 3 Qs at index ${i}: ${tags[i]}`).not.toBe(tags[i - 1]);
      expect(tags[i], `tag repeated within 3 Qs at index ${i}: ${tags[i]}`).not.toBe(tags[i - 2]);
      expect(tags[i], `tag repeated within 3 Qs at index ${i}: ${tags[i]}`).not.toBe(tags[i - 3]);
    }
    for (let i = 2; i < families.length; i++) {
      const threeInRow = families[i] === families[i - 1] && families[i - 1] === families[i - 2];
      expect(threeInRow, `3 consecutive family ${families[i]} at ${i}`).toBe(false);
    }
  });

  it('draws warmups from mastered Tier 2 tags once >= 8 tags are mastered', () => {
    const rng = createRng(77);
    const t12 = ALL_SKILL_TAGS.filter((t) => SKILL_TIERS[t] <= 2);
    const stats = makeMasteredMap(t12);
    let sawTier2Warmup = false;
    for (let i = 0; i < 30; i++) {
      const p = selectNextFlowPick(createInitialFlowState(), stats, rng);
      if (SKILL_TIERS[p.tag] === 2) sawTier2Warmup = true;
    }
    expect(sawTier2Warmup).toBe(true);
  });

  it('queues 1 softball on single miss, 2 on consecutive double-miss, and schedules sibling retest ~5 Qs later', () => {
    const s = createInitialFlowState();
    s.warmupRemaining = 0;
    s.mRunIdx = 5;

    const r1 = recordFlowOutcome(s, {
      tag: 'mul_2x1_l2r',
      kind: 'normal',
      isCorrect: false,
      isFast: false,
      firstTryClean: false,
    });
    expect(r1.state.softballRemaining).toBe(1);
    expect(r1.state.mRunIdx).toBe(computeMissRunIdx(5));
    expect(r1.state.retestQueue[0].tag).toBe('mul_2x1_l2r');

    const r2 = recordFlowOutcome(r1.state, {
      tag: 'add_2d_carry',
      kind: 'softball',
      isCorrect: false,
      isFast: false,
      firstTryClean: false,
    });
    expect(r2.state.softballRemaining).toBe(2);
  });

  it('uses max(idx - 2, floor(idx / 2)) for M_run miss drop', () => {
    expect(computeMissRunIdx(6)).toBe(4);
    expect(computeMissRunIdx(5)).toBe(3);
    expect(computeMissRunIdx(3)).toBe(1);
    expect(computeMissRunIdx(2)).toBe(1);
    expect(computeMissRunIdx(1)).toBe(0);
  });

  it('throttles 2nd+ BLITZ per session to half charge and 4 Qs length', () => {
    const s = createInitialFlowState();
    s.warmupRemaining = 0;
    s.surgePct = 90;

    const b1 = recordFlowOutcome(s, {
      tag: 'add_2d_nocarr',
      kind: 'normal',
      isCorrect: true,
      isFast: true,
      firstTryClean: true,
    });
    expect(b1.triggeredBlitz).toBe(true);
    expect(b1.state.blitzRemaining).toBe(FIRST_BLITZ_LENGTH);

    const cur = b1.state;
    cur.blitzRemaining = 0;
    cur.surgePct = 90;

    const almost = recordFlowOutcome(cur, {
      tag: 'add_2d_nocarr',
      kind: 'normal',
      isCorrect: true,
      isFast: true,
      firstTryClean: true,
    });
    expect(almost.triggeredBlitz).toBe(false);
    expect(almost.state.surgePct).toBe(99);

    const b2 = recordFlowOutcome(almost.state, {
      tag: 'add_2d_nocarr',
      kind: 'normal',
      isCorrect: true,
      isFast: false,
      firstTryClean: true,
    });
    expect(b2.triggeredBlitz).toBe(true);
    expect(b2.state.blitzRemaining).toBe(LATER_BLITZ_LENGTH);
  });

  it('computes PRD Golden Card probability ramp and cycles 12 Shepard tones', () => {
    expect(goldenTriggerProbability(1)).toBeCloseTo(0.032, 5);
    expect(goldenTriggerProbability(10)).toBeCloseTo(0.32, 5);
    expect(goldenTriggerProbability(40)).toBe(1);

    let s = createInitialFlowState();
    s.warmupRemaining = 0;
    const indices: number[] = [];
    for (let i = 0; i < 14; i++) {
      const res = recordFlowOutcome(s, {
        tag: 'add_2d_nocarr',
        kind: 'normal',
        isCorrect: true,
        isFast: true,
        firstTryClean: true,
      });
      indices.push(res.audioNoteIndex);
      s = res.state;
    }
    expect(indices).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1]);
  });
});
