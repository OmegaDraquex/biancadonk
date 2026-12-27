import { describe, expect, it } from 'vitest';
import { ALL_SKILL_TAGS } from '../adaptive';
import { createRng, generateProblemForTag } from '../generator';
import { explainProblem } from '../strategies';

describe('generator v2 (all 46 tags)', () => {
  it('generates finite pure-numeric problems with valid priorMs & worked explanations for every tag', () => {
    const rng = createRng(1337);
    for (const tag of ALL_SKILL_TAGS) {
      for (let i = 0; i < 6; i++) {
        const p = generateProblemForTag(tag, rng);
        expect(Number.isFinite(p.expectedAnswer), `${tag} finite`).toBe(true);
        expect(p.expectedText.length, `${tag} expectedText`).toBeGreaterThan(0);
        expect(p.priorMs, `${tag} priorMs`).toBeGreaterThan(0);
        const sol = explainProblem(p);
        expect(sol.steps.length, `${tag} explanation steps`).toBeGreaterThan(0);
      }
    }
  });

  it('produces exact integer Rule of 72 answers (r in {2,3,4,6,8,9,12,18,24})', () => {
    const rng = createRng(99);
    for (let i = 0; i < 20; i++) {
      const p = generateProblemForTag('biz_rule_72', rng);
      expect(Number.isInteger(p.expectedAnswer)).toBe(true);
      expect(p.unitLabel).toBe('yrs');
    }
  });

  it('assigns explicit unitLabel on all daily_time_math problems', () => {
    const rng = createRng(77);
    for (let i = 0; i < 20; i++) {
      const p = generateProblemForTag('daily_time_math', rng);
      expect(['min', 'hrs']).toContain(p.unitLabel);
    }
  });
});
