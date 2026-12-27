import { describe, expect, it } from 'vitest';
import { ALL_SKILL_TAGS } from '../adaptive';
import {
  createRng,
  generateDistinctProblemForTag,
  generateProblemForTag,
  mulDifficultyScore,
} from '../generator';
import { buildL2rMulSteps, explainProblem } from '../strategies';

describe('generator v2.6 (all 46 tags & audit invariants)', () => {
  it('defines 46 pure-numeric tags with valid finite answers, priorMs, and explanations', () => {
    expect(ALL_SKILL_TAGS.length).toBe(46);
    const rng = createRng(1337);
    for (const tag of ALL_SKILL_TAGS) {
      for (let i = 0; i < 6; i++) {
        const p = generateProblemForTag(tag, rng);
        expect(Number.isFinite(p.expectedAnswer), `${tag} finite`).toBe(true);
        expect(p.expectedText.length, `${tag} expectedText`).toBeGreaterThan(0);
        expect(p.priorMs, `${tag} priorMs`).toBeGreaterThan(0);
        const sol = explainProblem(p);
        expect(sol.steps.length, `${tag} explanation steps`).toBeGreaterThan(0);
        expect(sol.prompt, `${tag} explanation restores prompt`).toBeTruthy();
      }
    }
  });

  it('never silently re-tags any requested SkillTag across 30 draws', () => {
    const rng = createRng(2026);
    for (const tag of ALL_SKILL_TAGS) {
      for (let i = 0; i < 30; i++) {
        const p = generateProblemForTag(tag, rng);
        expect(p.skillTags[0], `expected ${tag}, got ${p.skillTags[0]}`).toBe(tag);
      }
    }
  });

  it('keeps decimalPlaces > 0 || allowNegative consistent within every tag (zero mode flip)', () => {
    const rng = createRng(4242);
    for (const tag of ALL_SKILL_TAGS) {
      const first = generateProblemForTag(tag, rng);
      const firstIsSubmit = first.decimalPlaces > 0 || first.allowNegative;
      for (let i = 0; i < 40; i++) {
        const p = generateProblemForTag(tag, rng);
        const isSubmit = p.decimalPlaces > 0 || p.allowNegative;
        expect(isSubmit, `${tag} flipped input mode on draw ${i}`).toBe(firstIsSubmit);
      }
    }
  });

  it('eliminates sign leak on dec_add_sub and mixes .X/.XX precision', () => {
    const rng = createRng(5150);
    let sawMixed = false;
    for (let i = 0; i < 60; i++) {
      const p = generateProblemForTag('dec_add_sub', rng);
      expect(p.allowNegative).toBe(true);
      if (/\.\d\s[+−]\s\d+\.\d\d/.test(p.prompt) || /\.\d\d\s[+−]\s\d+\.\d(?!\d)/.test(p.prompt)) {
        sawMixed = true;
      }
    }
    expect(sawMixed).toBe(true);
  });

  it('generates exact integer biz_margin_markup without 33% rounding artifacts', () => {
    const rng = createRng(9090);
    const answers = new Set<number>();
    for (let i = 0; i < 120; i++) {
      const p = generateProblemForTag('biz_margin_markup', rng);
      expect(Number.isInteger(p.expectedAnswer)).toBe(true);
      expect(p.expectedAnswer).not.toBe(33);
      answers.add(p.expectedAnswer);
    }
    expect(answers.size).toBeGreaterThanOrEqual(6);
  });

  it('keeps biz_tip_discount tips + two-tier stacked discounts preserving "then"', () => {
    const rng = createRng(31415);
    let sawTip = false;
    let sawStacked = false;
    for (let i = 0; i < 80; i++) {
      const p = generateProblemForTag('biz_tip_discount', rng);
      if (p.prompt.includes('tip')) sawTip = true;
      if (p.prompt.includes('\n') && p.prompt.includes('then')) sawStacked = true;
      expect(p.unitLabel).toBe('$');
    }
    expect(sawTip).toBe(true);
    expect(sawStacked).toBe(true);
  });

  it('generates parametric increases AND decreases in daily_pct_change', () => {
    const rng = createRng(27182);
    let sawInc = false;
    let sawDec = false;
    for (let i = 0; i < 60; i++) {
      const p = generateProblemForTag('daily_pct_change', rng);
      if (p.prompt.includes('+?%')) sawInc = true;
      if (p.prompt.includes('−?%')) sawDec = true;
    }
    expect(sawInc).toBe(true);
    expect(sawDec).toBe(true);
  });

  it('keeps sq_near_anchor strictly near 50/100 without 5-endings', () => {
    const rng = createRng(16180);
    let sawNear100 = false;
    for (let i = 0; i < 80; i++) {
      const p = generateProblemForTag('sq_near_anchor', rng);
      const n = p.operands[0];
      expect(n % 10).not.toBe(5);
      const near50 = n >= 41 && n <= 59;
      const near100 = n >= 91 && n <= 109;
      expect(near50 || near100).toBe(true);
      if (near100) sawNear100 = true;
    }
    expect(sawNear100).toBe(true);
  });

  it('bounds div_4x2_chunk to 4-digit dividends and div_6x2_chunk to 6-digit dividends + 4-digit quotients', () => {
    const rng = createRng(777);
    for (let i = 0; i < 60; i++) {
      const p4 = generateProblemForTag('div_4x2_chunk', rng);
      expect(p4.operands[0]).toBeGreaterThanOrEqual(1000);
      expect(p4.operands[0]).toBeLessThanOrEqual(9999);

      const p6 = generateProblemForTag('div_6x2_chunk', rng);
      expect(p6.operands[0]).toBeGreaterThanOrEqual(100_000);
      expect(p6.operands[0]).toBeLessThanOrEqual(999_999);
      expect(p6.expectedAnswer).toBeGreaterThanOrEqual(1000);
      expect(p6.expectedAnswer).toBeLessThanOrEqual(9999);
    }
  });

  it('keeps add_2d_nocarr reaching > 89 and mulDifficultyScore symmetric with no trailing zeroes', () => {
    const rng = createRng(888);
    let maxSum = 0;
    for (let i = 0; i < 200; i++) {
      const p = generateProblemForTag('add_2d_nocarr', rng);
      if (p.expectedAnswer > maxSum) maxSum = p.expectedAnswer;
    }
    expect(maxSum).toBeGreaterThan(89);

    expect(mulDifficultyScore(424, 68)).toBe(mulDifficultyScore(68, 424));
    expect(mulDifficultyScore(47, 36)).toBe(mulDifficultyScore(36, 47));

    for (let i = 0; i < 50; i++) {
      const m2 = generateProblemForTag('mul_dist_2x2', rng);
      expect(m2.operands[0] % 10).not.toBe(0);
      expect(m2.operands[1] % 10).not.toBe(0);
      const m3 = generateProblemForTag('mul_l2r_3x2', rng);
      expect(m3.operands[0] % 10).not.toBe(0);
      expect(m3.operands[1] % 10).not.toBe(0);
    }
  });

  it('formats multi-digit worked steps with commas and populates breakdownSteps', () => {
    const sol = buildL2rMulSteps(424, 68, 'mul_l2r_3x2');
    expect(sol.finalText).toBe('28,832');
    expect(sol.steps[0].resultText).toBe('25,440');
    expect(sol.steps[1].resultText).toBe('3,392');
    expect(sol.breakdownSteps && sol.breakdownSteps.length).toBeGreaterThanOrEqual(2);
  });

  it('avoids duplicate prompt collisions via generateDistinctProblemForTag', () => {
    const rng = createRng(101);
    const recent: string[] = [];
    for (let i = 0; i < 8; i++) {
      const p = generateDistinctProblemForTag('sq_ending_5', rng, recent, 15);
      const key = `sq_ending_5::${p.prompt}`;
      expect(recent).not.toContain(key);
      recent.push(key);
    }
  });

  it('produces exact integer Rule of 72 answers and explicit daily_time_math unitLabels', () => {
    const rng = createRng(99);
    for (let i = 0; i < 20; i++) {
      const r72 = generateProblemForTag('biz_rule_72', rng);
      expect(Number.isInteger(r72.expectedAnswer)).toBe(true);
      expect(r72.unitLabel).toBe('yrs');
      const tm = generateProblemForTag('daily_time_math', rng);
      expect(['min', 'hrs']).toContain(tm.unitLabel);
    }
  });
});
