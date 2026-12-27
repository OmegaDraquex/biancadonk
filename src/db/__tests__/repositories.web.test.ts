import { beforeEach, describe, expect, it } from 'vitest';
import {
  __resetWebStoreCacheForTests,
  getAppState,
  getEconomyState,
  getOwnedCollectibles,
  getSolvedTodayCount,
  openCapsuleAtomic,
  recordEndlessAttemptAtomic,
  resetAllProgress,
  setAppState,
} from '../repositories.web';

describe('repositories.web (localStorage/in-memory PWA store)', () => {
  beforeEach(() => {
    __resetWebStoreCacheForTests();
    resetAllProgress();
  });

  it('records attempts, updates economy/skills, and counts solved today', () => {
    const now = Date.now();
    const econ = recordEndlessAttemptAtomic({
      attempt: {
        timestamp: now,
        operation: 'mul',
        prompt: '6 × 7',
        expectedAnswer: 42,
        expectedText: '42',
        userAnswer: '42',
        isCorrect: true,
        responseMs: 1200,
        rawResponseMs: 1200,
        targetMs: 2000,
        firstTryClean: true,
        inputMode: 'submit',
        flowKind: 'normal',
        skillTags: ['mul_fact_hard'],
        sparksEarned: 3500,
      },
      factPair: [6, 7],
      sparksDelta: 3500,
      consumeBoost: false,
      flow: { surgePct: 24, goldenPrdN: 2, mRunIdx: 1 },
    });

    expect(econ.sparks).toBe(3500);
    expect(getSolvedTodayCount()).toBe(1);
  });

  it('guards openCapsuleAtomic against duplicate idempotency keys', () => {
    recordEndlessAttemptAtomic({
      attempt: {
        timestamp: Date.now(),
        operation: 'add',
        prompt: '12 + 34',
        expectedAnswer: 46,
        expectedText: '46',
        userAnswer: '46',
        isCorrect: true,
        responseMs: 1000,
        rawResponseMs: 1000,
        targetMs: 2000,
        firstTryClean: true,
        inputMode: 'submit',
        flowKind: 'normal',
        skillTags: ['add_2d_nocarr'],
        sparksEarned: 6000,
      },
      factPair: null,
      sparksDelta: 6000,
      consumeBoost: false,
      flow: { surgePct: 0, goldenPrdN: 0, mRunIdx: 0 },
    });

    const r1 = openCapsuleAtomic('cap_dup_1', ['starry_night', 'maxwell'], () => 0.1);
    expect(r1.ok).toBe(true);
    expect(r1.cost).toBe(3000);
    expect(r1.economy.sparks).toBe(3000);
    expect(getOwnedCollectibles().length).toBe(1);

    const r2 = openCapsuleAtomic('cap_dup_1', ['starry_night', 'maxwell'], () => 0.1);
    expect(r2.ok).toBe(false);
    expect(r2.economy.sparks).toBe(3000);
  });

  it('preserves user preferences across resetAllProgress', () => {
    setAppState('biancadonk_v2_prefs', '{"theme":"light"}');
    setAppState('econ_sparks', '500');
    resetAllProgress();
    expect(getEconomyState().sparks).toBe(0);
    expect(getAppState('biancadonk_v2_prefs')).toBe('{"theme":"light"}');
  });
});
