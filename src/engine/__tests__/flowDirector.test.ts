import { describe, expect, it } from 'vitest';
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

describe('flowDirector v2 (dual-regime BLITZ, PRD Golden, anti-tilt)', () => {
  it('starts every cold launch with 2 warmup softballs', () => {
    const rng = createRng(42);
    const stats = new Map<SkillTag, SkillStat>();
    let s = createInitialFlowState();

    const p1 = selectNextFlowPick(s, stats, rng);
    expect(p1.kind).toBe('warmup');
    const p2 = selectNextFlowPick(p1.state, stats, rng);
    expect(p2.kind).toBe('warmup');
    const p3 = selectNextFlowPick(p2.state, stats, rng);
    expect(p3.kind).not.toBe('warmup');
  });

  it('queues 1 softball on single miss, 2 on consecutive double-miss, and schedules sibling retest ~5 Qs later', () => {
    let s = createInitialFlowState();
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
    expect(r1.state.mRunIdx).toBe(computeMissRunIdx(5)); // max(3, 2) = 3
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

  it('uses max(idx - 2, floor(idx / 2)) for M_run miss drop (protects both low and high rungs)', () => {
    expect(computeMissRunIdx(6)).toBe(4);
    expect(computeMissRunIdx(5)).toBe(3);
    expect(computeMissRunIdx(3)).toBe(1);
    expect(computeMissRunIdx(2)).toBe(1); // NOT 0!
    expect(computeMissRunIdx(1)).toBe(0);
  });

  it('throttles 2nd+ BLITZ per session to half charge and 4 Qs length', () => {
    let s = createInitialFlowState();
    s.warmupRemaining = 0;
    s.surgePct = 90;

    // 1st BLITZ triggers at 5 Qs
    const b1 = recordFlowOutcome(s, {
      tag: 'add_2d_nocarr',
      kind: 'normal',
      isCorrect: true,
      isFast: true,
      firstTryClean: true,
    });
    expect(b1.triggeredBlitz).toBe(true);
    expect(b1.state.blitzRemaining).toBe(FIRST_BLITZ_LENGTH);

    // Finish 1st BLITZ
    let cur = b1.state;
    cur.blitzRemaining = 0;
    cur.surgePct = 90;

    // 2nd BLITZ needs half charge (+9 instead of +18), so 90 + 9 = 99 (does NOT trigger yet!)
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

  it('computes PRD Golden Card probability ramp cleanly', () => {
    expect(goldenTriggerProbability(1)).toBeCloseTo(0.032, 5);
    expect(goldenTriggerProbability(10)).toBeCloseTo(0.32, 5);
    expect(goldenTriggerProbability(40)).toBe(1);
  });

  it('persists surgePct and goldenPrdN across launches (fixing Line-session starvation)', () => {
    const s = createInitialFlowState({ surgePct: 68, goldenPrdN: 7, mRunIdx: 3 });
    expect(s.surgePct).toBe(68);
    expect(s.goldenPrdN).toBe(7);
    expect(s.mRunIdx).toBe(2); // gently cooled by 1 rung
  });

  it('cycles audioNoteIndex seamlessly through 12 chromatic Shepard tones and resets on miss', () => {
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

    const miss = recordFlowOutcome(s, {
      tag: 'add_2d_nocarr',
      kind: 'normal',
      isCorrect: false,
      isFast: false,
      firstTryClean: false,
    });
    expect(miss.state.audioStep).toBe(0);
    expect(miss.audioNoteIndex).toBe(0);
  });
});
