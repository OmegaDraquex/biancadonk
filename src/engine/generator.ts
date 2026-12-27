import { SKILL_TIERS, computeProblemPriorMs } from './adaptive';
import {
  STRATEGY_MAP,
  fmtNumComma,
  maybeSwap,
  mulDifficultyScore,
} from './strategies';
import type {
  DifficultyTier,
  Problem,
  SkillTag,
  StrategyId,
} from './types';

export { mulDifficultyScore };

export function createRng(seed?: number): () => number {
  let a = seed !== undefined ? seed >>> 0 : (Math.random() * 0xffffffff) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ri(min: number, max: number, rng: () => number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function scaleDecimal(val: number, dp: number): number {
  const f = 10 ** dp;
  return Math.round((val + Number.EPSILON) * f) / f;
}

function fmtNum(val: number): string {
  if (Object.is(val, -0)) return '0';
  return Number.isInteger(val) ? String(val) : String(val);
}

function makeProblemId(prefix: string, rng: () => number): string {
  return `${prefix}_${Math.floor(rng() * 1e9)}`;
}

function attachPrior(p: Problem): Problem {
  return { ...p, priorMs: computeProblemPriorMs(p) };
}

function buildFactMul(a: number, b: number, tag: SkillTag, rng: () => number): Problem {
  const [pA, pB] = maybeSwap(a, b, rng);
  return {
    id: makeProblemId('fact_m', rng),
    operation: 'mul',
    prompt: `${pA} × ${pB}`,
    expectedAnswer: a * b,
    expectedText: String(a * b),
    operands: [pA, pB],
    decimalPlaces: 0,
    allowNegative: false,
    skillTags: [tag],
    tier: SKILL_TIERS[tag],
    recommendedStrategyId: a === 9 || b === 9 || a === 11 || b === 11 ? 'mul_near_10_11' : 'mul_l2r_2x1',
  };
}

function buildFactDiv(a: number, b: number, rng: () => number): Problem {
  const dividend = a * b;
  return {
    id: makeProblemId('fact_d', rng),
    operation: 'div',
    prompt: `${dividend} ÷ ${a}`,
    expectedAnswer: b,
    expectedText: String(b),
    operands: [dividend, a],
    decimalPlaces: 0,
    allowNegative: false,
    skillTags: ['div_fact_inv'],
    tier: 1,
    recommendedStrategyId: 'div_chunking',
  };
}

function generateTerminatingFracDec(rng: () => number): Problem {
  const kind = ri(0, 2, rng);
  if (kind === 0) {
    const d = pick([2, 4, 5, 8], rng);
    const n = ri(1, d - 1, rng);
    const fracVal = n / d;
    const dec = pick([0.25, 0.5, 0.75, 0.125, 0.375, 0.625, 0.2, 0.4, 0.6, 0.8], rng);
    const ans = scaleDecimal(fracVal + dec, 3);
    return {
      id: makeProblemId('fdt', rng),
      operation: 'frac_dec',
      prompt: `${n}/${d} + ${dec}`,
      expectedAnswer: ans,
      expectedText: fmtNum(ans),
      operands: [n, d, dec],
      decimalPlaces: 3,
      allowNegative: false,
      skillTags: ['frac_dec_terminating'],
      tier: SKILL_TIERS.frac_dec_terminating,
      recommendedStrategyId: 'pct_anchor_split',
      referenceHint: `${n}/${d} = ${fracVal}`,
    };
  }
  if (kind === 1) {
    const d = pick([4, 5, 8, 16, 20, 25], rng);
    const n = ri(1, Math.min(d - 1, 11), rng);
    const base = d * ri(2, 12, rng);
    const ans = (base / d) * n;
    return {
      id: makeProblemId('fdo', rng),
      operation: 'frac_dec',
      prompt: `${n}/${d} of ${base}`,
      expectedAnswer: ans,
      expectedText: String(ans),
      operands: [n, d, base],
      decimalPlaces: 3,
      allowNegative: false,
      skillTags: ['frac_dec_terminating'],
      tier: SKILL_TIERS.frac_dec_terminating,
      recommendedStrategyId: 'div_chunking',
      referenceHint: `(${base} ÷ ${d}) × ${n}`,
    };
  }
  const factor = pick([0.25, 0.5, 0.75, 1.25, 1.5, 2.5, 0.125], rng);
  const mult = pick([8, 12, 16, 20, 24, 32, 40, 48], rng);
  const ans = scaleDecimal(factor * mult, 2);
  return {
    id: makeProblemId('fdm', rng),
    operation: 'frac_dec',
    prompt: `${factor} × ${mult}`,
    expectedAnswer: ans,
    expectedText: fmtNum(ans),
    operands: [factor, mult],
    decimalPlaces: 3,
    allowNegative: false,
    skillTags: ['frac_dec_terminating'],
    tier: SKILL_TIERS.frac_dec_terminating,
    recommendedStrategyId: 'mul_halve_double',
  };
}

/**
 * Generates a pure-numeric problem targeting any of the 46 endless SkillTags.
 * Guarantees zero silent re-tagging, consistent input mode per tag, and balanced distributions.
 */
export function generateProblemForTag(tag: SkillTag, rng: () => number): Problem {
  const tier: DifficultyTier = SKILL_TIERS[tag];

  switch (tag) {
    case 'add_2d_nocarr': {
      const a1 = ri(1, 8, rng);
      const a0 = ri(1, 8, rng);
      const b1 = ri(1, 9 - a1, rng);
      const b0 = ri(1, 9 - a0, rng);
      const a = a1 * 10 + a0;
      const b = b1 * 10 + b0;
      const [pA, pB] = maybeSwap(a, b, rng);
      return attachPrior({
        id: makeProblemId('a2n', rng),
        operation: 'add',
        prompt: `${pA} + ${pB}`,
        expectedAnswer: a + b,
        expectedText: String(a + b),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'add_l2r',
      });
    }
    case 'add_2d_carry': {
      const a0 = ri(4, 9, rng);
      const b0 = ri(10 - a0, 9, rng);
      const a = ri(1, 8, rng) * 10 + a0;
      const b = ri(1, 8, rng) * 10 + b0;
      const [pA, pB] = maybeSwap(a, b, rng);
      return attachPrior({
        id: makeProblemId('a2c', rng),
        operation: 'add',
        prompt: `${pA} + ${pB}`,
        expectedAnswer: a + b,
        expectedText: String(a + b),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'add_round_comp',
      });
    }
    case 'sub_2d_noborr': {
      const a1 = ri(3, 9, rng);
      const a0 = ri(4, 9, rng);
      const b1 = ri(1, a1 - 1, rng);
      const b0 = ri(1, a0 - 1, rng);
      const a = a1 * 10 + a0;
      const b = b1 * 10 + b0;
      return attachPrior({
        id: makeProblemId('s2n', rng),
        operation: 'sub',
        prompt: `${a} − ${b}`,
        expectedAnswer: a - b,
        expectedText: String(a - b),
        operands: [a, b],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'sub_complement',
      });
    }
    case 'sub_2d_borrow': {
      const a0 = ri(0, 6, rng);
      const b0 = ri(a0 + 1, 9, rng);
      const a1 = ri(4, 9, rng);
      const b1 = ri(1, a1 - 2, rng);
      const a = a1 * 10 + a0;
      const b = b1 * 10 + b0;
      return attachPrior({
        id: makeProblemId('s2b', rng),
        operation: 'sub',
        prompt: `${a} − ${b}`,
        expectedAnswer: a - b,
        expectedText: String(a - b),
        operands: [a, b],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'sub_complement',
      });
    }
    case 'mul_fact_easy': {
      const a = pick([2, 3, 4, 5, 10], rng);
      const b = ri(2, 12, rng);
      return attachPrior(buildFactMul(a, b, 'mul_fact_easy', rng));
    }
    case 'mul_fact_hard': {
      const a = pick([6, 7, 8, 9, 11, 12], rng);
      const b = pick([6, 7, 8, 9, 11, 12], rng);
      return attachPrior(buildFactMul(a, b, 'mul_fact_hard', rng));
    }
    case 'div_fact_inv': {
      const a = ri(2, 12, rng);
      const b = ri(2, 12, rng);
      return attachPrior(buildFactDiv(a, b, rng));
    }
    // T1: Integer Making Change (uniform bills)
    case 'daily_change_int': {
      const bill = pick([20, 50, 100, 200], rng);
      const spent = bill === 20 ? ri(3, 18, rng) : ri(11, bill - 7, rng);
      const ans = bill - spent;
      return attachPrior({
        id: makeProblemId('dci', rng),
        operation: 'sub',
        prompt: `$${bill} − $${spent}`,
        expectedAnswer: ans,
        expectedText: String(ans),
        operands: [bill, spent],
        decimalPlaces: 0,
        allowNegative: false,
        unitLabel: '$',
        skillTags: [tag],
        tier: SKILL_TIERS.daily_change_int,
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Complement to Bill',
          steps: [
            { expression: `$${spent} → $${Math.ceil(spent / 10) * 10}`, note: 'Bridge up to next ten', resultText: `+$${Math.ceil(spent / 10) * 10 - spent}` },
            { expression: `$${Math.ceil(spent / 10) * 10} → $${bill}`, note: 'Add remaining tens', resultText: `+$${bill - Math.ceil(spent / 10) * 10}` },
          ],
          finalText: `$${ans}`,
        },
      });
    }
    case 'add_3d_l2r':
      return attachPrior(STRATEGY_MAP.add_l2r.generatePracticeProblem(rng, 1));
    case 'add_round_comp':
      return attachPrior(STRATEGY_MAP.add_round_comp.generatePracticeProblem(rng, 1));
    case 'sub_3d_l2r': {
      const a = ri(420, 989, rng);
      const b = ri(135, a - 45, rng);
      return attachPrior({
        id: makeProblemId('s3', rng),
        operation: 'sub',
        prompt: `${a} − ${b}`,
        expectedAnswer: a - b,
        expectedText: String(a - b),
        operands: [a, b],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'sub_complement',
      });
    }
    case 'sub_complement':
      return attachPrior(STRATEGY_MAP.sub_complement.generatePracticeProblem(rng, 1));
    case 'mul_2x1_l2r': {
      let a = ri(23, 98, rng);
      for (let i = 0; i < 12 && a % 10 === 0; i++) a = ri(23, 98, rng);
      const b = ri(3, 9, rng);
      const [pA, pB] = maybeSwap(a, b, rng);
      return attachPrior({
        id: makeProblemId('m21', rng),
        operation: 'mul',
        prompt: `${pA} × ${pB}`,
        expectedAnswer: a * b,
        expectedText: String(a * b),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'mul_l2r_2x1',
      });
    }
    case 'mul_3x1_l2r': {
      let a = ri(112, 689, rng);
      for (let i = 0; i < 16; i++) {
        if (a % 10 !== 0 && (Math.floor(a / 10) % 10 !== 0 || rng() < 0.10)) break;
        a = ri(112, 689, rng);
      }
      const b = ri(3, 9, rng);
      const [pA, pB] = maybeSwap(a, b, rng);
      return attachPrior({
        id: makeProblemId('m31', rng),
        operation: 'mul',
        prompt: `${pA} × ${pB}`,
        expectedAnswer: a * b,
        expectedText: String(a * b),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'mul_l2r_2x1',
      });
    }
    case 'mul_halve_double':
      return attachPrior(STRATEGY_MAP.mul_halve_double.generatePracticeProblem(rng, 1));
    case 'mul_round_adjust':
      return attachPrior(STRATEGY_MAP.mul_round_adjust.generatePracticeProblem(rng, 1));
    case 'mul_friendly_5_25':
      return attachPrior(STRATEGY_MAP.mul_friendly_5_25.generatePracticeProblem(rng, 1));
    case 'mul_near_10_11':
      return attachPrior(STRATEGY_MAP.mul_near_10_11.generatePracticeProblem(rng, 1));
    case 'div_3x1_chunk': {
      const d = ri(3, 9, rng);
      const q = ri(18, 125, rng);
      return attachPrior({
        id: makeProblemId('d31', rng),
        operation: 'div',
        prompt: `${d * q} ÷ ${d}`,
        expectedAnswer: q,
        expectedText: String(q),
        operands: [d * q, d],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'div_chunking',
      });
    }
    case 'sq_ending_5': {
      const n = ri(2, 9, rng) * 10 + 5;
      return attachPrior({
        id: makeProblemId('sq5', rng),
        operation: 'square',
        prompt: `${n}²`,
        expectedAnswer: n * n,
        expectedText: String(n * n),
        operands: [n],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'sq_anchors',
      });
    }
    case 'sq_11_30': {
      const n = ri(11, 30, rng);
      return attachPrior({
        id: makeProblemId('sq30', rng),
        operation: 'square',
        prompt: `${n}²`,
        expectedAnswer: n * n,
        expectedText: String(n * n),
        operands: [n],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'sq_anchors',
      });
    }
    case 'pct_anchor':
      return attachPrior(STRATEGY_MAP.pct_anchor_split.generatePracticeProblem(rng, 1));

    // NEW T2: Decimal Bill Change
    case 'daily_change_dec': {
      const bill = pick([20, 50, 100], rng);
      const cents = pick([15, 25, 35, 45, 55, 65, 75, 85, 95, 20, 40, 60, 80], rng);
      const dollars = ri(3, bill - 2, rng);
      const spentCents = dollars * 100 + cents;
      const ans = scaleDecimal((bill * 100 - spentCents) / 100, 2);
      const nextDollar = dollars + 1;
      const remCents = 100 - cents;
      return attachPrior({
        id: makeProblemId('dcd', rng),
        operation: 'sub',
        prompt: `$${bill} − $${dollars}.${String(cents).padStart(2, '0')}`,
        expectedAnswer: ans,
        expectedText: ans.toFixed(2),
        operands: [bill, spentCents / 100],
        decimalPlaces: 2,
        allowNegative: false,
        skillTags: [tag],
        tier: 2,
        unitLabel: '$',
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Count Up Dollars & Cents',
          steps: [
            { expression: `${cents}¢ → 100¢`, note: `Bridge to $${nextDollar}`, resultText: `${remCents}¢` },
            { expression: `$${bill} − $${nextDollar}`, note: 'Whole dollars left', resultText: `$${bill - nextDollar}` },
          ],
          finalText: `$${ans.toFixed(2)}`,
        },
      });
    }
    // T2: Split Checks & Unit Prices (consistent decimalPlaces: 2 -> submit mode)
    case 'daily_unit_split': {
      const people = pick([3, 4, 5, 6, 8], rng);
      if (rng() < 0.55) {
        const each = ri(9, 48, rng);
        const total = people * each;
        return attachPrior({
          id: makeProblemId('dus', rng),
          operation: 'div',
          prompt: `$${total} split ${people} ways`,
          expectedAnswer: each,
          expectedText: String(each),
          operands: [total, people],
          decimalPlaces: 2,
          allowNegative: false,
          unitLabel: '$/ea',
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'daily_practical',
          workedSolution: {
            strategyId: 'daily_practical',
            strategyTitle: 'Bill Split Chunking',
            steps: [
              { expression: `$${total} ÷ ${people}`, note: 'Split into friendly multiples', resultText: `$${each}` },
            ],
            finalText: `$${each}`,
          },
        });
      }
      const qty = pick([2, 4, 5, 8], rng);
      const unitCents = pick([125, 150, 175, 225, 250, 275, 325, 350, 425, 450], rng);
      const total = scaleDecimal((qty * unitCents) / 100, 2);
      const unit = scaleDecimal(unitCents / 100, 2);
      return attachPrior({
        id: makeProblemId('dup', rng),
        operation: 'div',
        prompt: `$${total.toFixed(2)} for ${qty} — each?`,
        expectedAnswer: unit,
        expectedText: unit.toFixed(2),
        operands: [total, qty],
        decimalPlaces: 2,
        allowNegative: false,
        unitLabel: '$/ea',
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Unit Price Halving',
          steps: [
            { expression: `$${total.toFixed(2)} ÷ ${qty}`, note: 'Divide dollars, then cents', resultText: `$${unit.toFixed(2)}` },
          ],
          finalText: `$${unit.toFixed(2)}`,
        },
      });
    }
    // T2: Single-unit Time Math (consistent decimalPlaces: 2 -> submit mode)
    case 'daily_time_math': {
      const kind = ri(0, 2, rng);
      if (kind === 0) {
        const m1 = pick([25, 35, 40, 45, 50, 55, 75, 80, 95], rng);
        const m2 = pick([15, 25, 35, 40, 45, 50, 55], rng);
        const ans = m1 + m2;
        return attachPrior({
          id: makeProblemId('dtm', rng),
          operation: 'add',
          prompt: `${m1}m + ${m2}m = ? min`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [m1, m2],
          decimalPlaces: 2,
          allowNegative: false,
          unitLabel: 'min',
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'daily_practical',
          workedSolution: {
            strategyId: 'daily_practical',
            strategyTitle: 'Add Minutes Left-to-Right',
            steps: [
              { expression: `${m1} + ${Math.floor(m2 / 10) * 10} + ${m2 % 10}`, note: 'Keep everything in minutes', resultText: String(ans) },
            ],
            finalText: `${ans} min`,
          },
        });
      }
      if (kind === 1) {
        const hrs = pick([1.5, 2.5, 3.5, 4.5, 2.25, 1.75], rng);
        const ans = Math.round(hrs * 60);
        return attachPrior({
          id: makeProblemId('dth', rng),
          operation: 'mul',
          prompt: `${hrs} hrs = ? min`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [hrs, 60],
          decimalPlaces: 2,
          allowNegative: false,
          unitLabel: 'min',
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'daily_practical',
          workedSolution: {
            strategyId: 'daily_practical',
            strategyTitle: 'Whole Hours + Quarter/Half',
            steps: [
              { expression: `${Math.floor(hrs)}×60 + ${Math.round((hrs % 1) * 60)}`, note: '1 hr = 60m, 0.25 hr = 15m, 0.5 hr = 30m', resultText: `${ans} min` },
            ],
            finalText: `${ans} min`,
          },
        });
      }
      const quarterHours = pick([6, 10, 14, 18, 9, 11, 15], rng);
      const mins = quarterHours * 15;
      const ans = scaleDecimal(mins / 60, 2);
      return attachPrior({
        id: makeProblemId('dtq', rng),
        operation: 'div',
        prompt: `${mins} min = ? hrs`,
        expectedAnswer: ans,
        expectedText: fmtNum(ans),
        operands: [mins, 60],
        decimalPlaces: 2,
        allowNegative: false,
        unitLabel: 'hrs',
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Chunk by 60 min',
          steps: [
            { expression: `${Math.floor(mins / 60)}h + ${mins % 60}m`, note: 'Every 15m = 0.25 hr', resultText: `${fmtNum(ans)} hrs` },
          ],
          finalText: `${fmtNum(ans)} hrs`,
        },
      });
    }
    // T2: Scale & Zeroes (power-of-10 scaling)
    case 'daily_scale_zeroes': {
      const kind = ri(0, 2, rng);
      if (kind === 0) {
        const a = ri(2, 9, rng) * pick([10, 100], rng);
        const b = ri(2, 9, rng) * pick([10, 100], rng);
        const ans = a * b;
        return attachPrior({
          id: makeProblemId('dsz', rng),
          operation: 'mul',
          prompt: `${fmtNumComma(a)} × ${fmtNumComma(b)}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [a, b],
          decimalPlaces: 0,
          allowNegative: false,
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'daily_practical',
          workedSolution: {
            strategyId: 'daily_practical',
            strategyTitle: 'Strip & Restore Zeroes',
            steps: [
              { expression: `${String(a).replace(/0+$/, '')} × ${String(b).replace(/0+$/, '')}`, note: 'Multiply leading digits', resultText: String(Number(String(a).replace(/0+$/, '')) * Number(String(b).replace(/0+$/, ''))) },
              { expression: 'Append total zeroes', note: 'Count zeroes from both factors', resultText: fmtNumComma(ans) },
            ],
            finalText: fmtNumComma(ans),
          },
        });
      }
      if (kind === 1) {
        const cases: Array<[string, number, number]> = [
          ['$0.45', 100, 45],
          ['$1.25', 100, 125],
          ['$2.40', 10, 24],
          ['$3.50', 10, 35],
          ['$0.85', 100, 85],
          ['$4.20', 10, 42],
          ['$12.50', 10, 125],
          ['$0.35', 100, 35],
          ['$1.60', 10, 16],
          ['$0.75', 100, 75],
        ];
        const [priceLabel, factor, ans] = pick(cases, rng);
        const places = factor === 100 ? 2 : 1;
        return attachPrior({
          id: makeProblemId('dsp', rng),
          operation: 'mul',
          prompt: `${priceLabel} × ${factor}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [ans / factor, factor],
          decimalPlaces: 0,
          allowNegative: false,
          unitLabel: '$',
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'daily_practical',
          workedSolution: {
            strategyId: 'daily_practical',
            strategyTitle: 'Shift Decimal Right',
            steps: [
              { expression: `${priceLabel} × ${factor}`, note: `Shift decimal ${places} place${places > 1 ? 's' : ''} right`, resultText: `$${ans}` },
            ],
            finalText: `$${ans}`,
          },
        });
      }
      const d = ri(2, 9, rng) * 10;
      const q = ri(2, 9, rng) * pick([10, 100], rng);
      const dividend = d * q;
      return attachPrior({
        id: makeProblemId('dsd', rng),
        operation: 'div',
        prompt: `${fmtNumComma(dividend)} ÷ ${d}`,
        expectedAnswer: q,
        expectedText: String(q),
        operands: [dividend, d],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Cancel Matching Zeroes',
          steps: [
            { expression: `${fmtNumComma(dividend / 10)} ÷ ${d / 10}`, note: 'Cancel 1 zero from both sides', resultText: fmtNumComma(q) },
          ],
          finalText: fmtNumComma(q),
        },
      });
    }
    // T2: Missing Operand (5 uniform variants)
    case 'comp_missing_operand': {
      const kind = ri(0, 4, rng);
      if (kind === 0) {
        const a = ri(3, 12, rng);
        const ans = ri(4, 15, rng);
        const prod = a * ans;
        return attachPrior({
          id: makeProblemId('cmo', rng),
          operation: 'missing',
          prompt: `${a} × ? = ${prod}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [prod, a],
          decimalPlaces: 0,
          allowNegative: false,
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'comp_shortcut',
          workedSolution: {
            strategyId: 'comp_shortcut',
            strategyTitle: 'Invert Multiplication',
            steps: [{ expression: `${prod} ÷ ${a}`, note: 'Divide product by known factor', resultText: String(ans) }],
            finalText: String(ans),
          },
        });
      }
      if (kind === 1) {
        const b = ri(18, 79, rng);
        const ans = ri(19, 89, rng);
        const total = b + ans;
        return attachPrior({
          id: makeProblemId('cma', rng),
          operation: 'missing',
          prompt: `? + ${b} = ${total}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [total, b],
          decimalPlaces: 0,
          allowNegative: false,
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'sub_complement',
          workedSolution: {
            strategyId: 'sub_complement',
            strategyTitle: 'Count Up from Known Addend',
            steps: [{ expression: `${total} − ${b}`, note: 'Difference equals missing addend', resultText: String(ans) }],
            finalText: String(ans),
          },
        });
      }
      if (kind === 2) {
        const d = ri(3, 12, rng);
        const q = ri(3, 14, rng);
        const dividend = d * q;
        return attachPrior({
          id: makeProblemId('cmd', rng),
          operation: 'missing',
          prompt: `${dividend} ÷ ? = ${q}`,
          expectedAnswer: d,
          expectedText: String(d),
          operands: [dividend, q],
          decimalPlaces: 0,
          allowNegative: false,
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'div_chunking',
          workedSolution: {
            strategyId: 'div_chunking',
            strategyTitle: 'Swap Divisor & Quotient',
            steps: [{ expression: `${dividend} ÷ ${q}`, note: 'Missing divisor = dividend ÷ quotient', resultText: String(d) }],
            finalText: String(d),
          },
        });
      }
      if (kind === 3) {
        const a = ri(35, 120, rng);
        const ans = ri(12, Math.min(68, a - 12), rng);
        const diff = a - ans;
        return attachPrior({
          id: makeProblemId('cms', rng),
          operation: 'missing',
          prompt: `${a} − ? = ${diff}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [a, diff],
          decimalPlaces: 0,
          allowNegative: false,
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'sub_complement',
          workedSolution: {
            strategyId: 'sub_complement',
            strategyTitle: 'Find Missing Subtrahend',
            steps: [{ expression: `${a} − ${diff}`, note: 'Subtract result from start', resultText: String(ans) }],
            finalText: String(ans),
          },
        });
      }
      const d = ri(3, 12, rng);
      const q = ri(4, 15, rng);
      const dividend = d * q;
      return attachPrior({
        id: makeProblemId('cmq', rng),
        operation: 'missing',
        prompt: `? ÷ ${d} = ${q}`,
        expectedAnswer: dividend,
        expectedText: String(dividend),
        operands: [d, q],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'comp_shortcut',
        workedSolution: {
          strategyId: 'comp_shortcut',
          strategyTitle: 'Invert Division',
          steps: [{ expression: `${q} × ${d}`, note: 'Multiply quotient by divisor', resultText: String(dividend) }],
          finalText: String(dividend),
        },
      });
    }
    // NEW T2: Anchor Fraction -> % Cache
    case 'comp_frac_pct_anchor': {
      const anchors: Array<[string, number, string]> = [
        ['1/8', 12.5, 'Half of 25% (1/4)'],
        ['3/8', 37.5, '3 × 12.5% = 37.5%'],
        ['5/8', 62.5, '50% + 12.5% = 62.5%'],
        ['7/8', 87.5, '100% − 12.5% = 87.5%'],
        ['1/5', 20, '100 ÷ 5 = 20%'],
        ['2/5', 40, '2 × 20% = 40%'],
        ['3/5', 60, '3 × 20% = 60%'],
        ['4/5', 80, '4 × 20% = 80%'],
        ['1/4', 25, 'Quarter of 100%'],
        ['3/4', 75, '3 × 25% = 75%'],
        ['3/20', 15, '1/20 = 5%, ×3 = 15%'],
        ['7/20', 35, '7 × 5% = 35%'],
        ['9/20', 45, '9 × 5% = 45%'],
        ['11/20', 55, '50% + 5% = 55%'],
        ['13/20', 65, '65%'],
        ['3/25', 12, '1/25 = 4%, ×3 = 12%'],
        ['7/25', 28, '7 × 4% = 28%'],
        ['1/16', 6.25, 'Half of 12.5% (1/8)'],
      ];
      const [label, pct, hint] = pick(anchors, rng);
      return attachPrior({
        id: makeProblemId('cfp', rng),
        operation: 'pct',
        prompt: `${label} = ?%`,
        expectedAnswer: pct,
        expectedText: fmtNum(pct),
        operands: [pct],
        decimalPlaces: 2,
        allowNegative: false,
        unitLabel: '%',
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'comp_shortcut',
        workedSolution: {
          strategyId: 'comp_shortcut',
          strategyTitle: 'Anchor Fraction Cache',
          steps: [{ expression: `${label} × 100%`, note: hint, resultText: `${fmtNum(pct)}%` }],
          finalText: `${fmtNum(pct)}%`,
        },
      });
    }
    case 'sq_near_anchor':
      return attachPrior(STRATEGY_MAP.sq_anchors.generatePracticeProblem(rng, 1));
    case 'mul_dist_2x2':
      return attachPrior(STRATEGY_MAP.mul_dist_2x2.generatePracticeProblem(rng, 1));
    case 'div_4x2_chunk': {
      const d = ri(12, 48, rng);
      const qMin = Math.ceil(1000 / d);
      const qMax = Math.min(250, Math.floor(9999 / d));
      const q = ri(qMin, Math.max(qMin, qMax), rng);
      return attachPrior({
        id: makeProblemId('d42', rng),
        operation: 'div',
        prompt: `${fmtNumComma(d * q)} ÷ ${d}`,
        expectedAnswer: q,
        expectedText: String(q),
        operands: [d * q, d],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'div_chunking',
      });
    }
    case 'dec_add_sub': {
      let aInt = ri(125, 995, rng);
      let bInt = ri(45, 785, rng);
      let aStr = (aInt / 100).toFixed(2);
      let bStr = (bInt / 100).toFixed(2);
      // ~40% mix .X and .XX precision to train place-value alignment
      if (rng() < 0.40) {
        const oneDecInt = ri(12, 95, rng) * 10;
        let twoDecInt = ri(45, 785, rng);
        if (twoDecInt % 10 === 0) twoDecInt += pick([1, 2, 3, 5, 7, 8], rng);
        if (rng() < 0.5) {
          aInt = oneDecInt;
          bInt = twoDecInt;
          aStr = (aInt / 100).toFixed(1);
          bStr = (bInt / 100).toFixed(2);
        } else {
          aInt = twoDecInt;
          bInt = oneDecInt;
          aStr = (aInt / 100).toFixed(2);
          bStr = (bInt / 100).toFixed(1);
        }
      }
      const isAdd = rng() < 0.55;
      const a = scaleDecimal(aInt / 100, 2);
      const b = scaleDecimal(bInt / 100, 2);
      const ans = isAdd ? scaleDecimal((aInt + bInt) / 100, 2) : scaleDecimal((aInt - bInt) / 100, 2);
      return attachPrior({
        id: makeProblemId('das', rng),
        operation: isAdd ? 'add' : 'sub',
        prompt: isAdd ? `${aStr} + ${bStr}` : `${aStr} − ${bStr}`,
        expectedAnswer: ans,
        expectedText: fmtNum(ans),
        operands: [a, b],
        decimalPlaces: 2,
        allowNegative: true, // unconditional: eliminates +/− keypad sign leak!
        skillTags: [tag],
        tier,
        recommendedStrategyId: isAdd ? 'add_l2r' : 'sub_complement',
      });
    }
    case 'dec_mul_div': {
      if (rng() < 0.65) {
        let aInt = ri(12, 78, rng);
        let bInt = ri(12, 58, rng);
        for (let i = 0; i < 16; i++) {
          if (aInt % 10 !== 0 && (aInt % 5 !== 0 || rng() >= 0.70)) break;
          aInt = ri(12, 78, rng);
        }
        for (let i = 0; i < 16; i++) {
          if (bInt % 10 !== 0 && (bInt % 5 !== 0 || rng() >= 0.70)) break;
          bInt = ri(12, 58, rng);
        }
        const a = scaleDecimal(aInt / 10, 1);
        const b = scaleDecimal(bInt / 10, 1);
        const ans = scaleDecimal((aInt * bInt) / 100, 2);
        return attachPrior({
          id: makeProblemId('dm', rng),
          operation: 'mul',
          prompt: `${a.toFixed(1)} × ${b.toFixed(1)}`,
          expectedAnswer: ans,
          expectedText: fmtNum(ans),
          operands: [a, b],
          decimalPlaces: 2,
          allowNegative: false,
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'mul_dist_2x2',
        });
      }
      const dInt = pick([2, 4, 5, 8, 12, 15, 25], rng);
      const qInt = ri(12, 96, rng);
      const dividend = scaleDecimal((dInt * qInt) / 100, 2);
      const divisor = scaleDecimal(dInt / 10, 1);
      const ans = scaleDecimal(qInt / 10, 1);
      return attachPrior({
        id: makeProblemId('dd', rng),
        operation: 'div',
        prompt: `${dividend} ÷ ${divisor}`,
        expectedAnswer: ans,
        expectedText: fmtNum(ans),
        operands: [dividend, divisor],
        decimalPlaces: 2,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'div_chunking',
      });
    }
    case 'neg_signed': {
      const r = rng();
      if (r < 0.40) {
        const a = ri(-95, -8, rng);
        const b = ri(12, 120, rng);
        const isAdd = rng() < 0.6;
        const ans = isAdd ? a + b : a - b;
        return attachPrior({
          id: makeProblemId('neg', rng),
          operation: isAdd ? 'add' : 'sub',
          prompt: `${a} ${isAdd ? '+' : '−'} ${b}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [a, b],
          decimalPlaces: 0,
          allowNegative: true,
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'sub_complement',
        });
      }
      if (r < 0.75) {
        // pos − larger_pos
        const a = ri(12, 65, rng);
        const b = a + ri(8, 75, rng);
        const ans = a - b;
        return attachPrior({
          id: makeProblemId('negp', rng),
          operation: 'sub',
          prompt: `${a} − ${b}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [a, b],
          decimalPlaces: 0,
          allowNegative: true,
          skillTags: [tag],
          tier,
          recommendedStrategyId: 'sub_complement',
          workedSolution: {
            strategyId: 'sub_complement',
            strategyTitle: 'Flip & Negate',
            steps: [{ expression: `−(${b} − ${a})`, note: 'Subtract smaller from larger, keep − sign', resultText: String(ans) }],
            finalText: String(ans),
          },
        });
      }
      // a − (−b) = a + b
      const a = ri(-55, 45, rng);
      const b = ri(8, 65, rng);
      const ans = a + b;
      return attachPrior({
        id: makeProblemId('negn', rng),
        operation: 'sub',
        prompt: `${a} − (−${b})`,
        expectedAnswer: ans,
        expectedText: String(ans),
        operands: [a, -b],
        decimalPlaces: 0,
        allowNegative: true,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'add_l2r',
        workedSolution: {
          strategyId: 'add_l2r',
          strategyTitle: 'Subtracting a Negative Adds',
          steps: [{ expression: `${a} + ${b}`, note: 'Double negative becomes +', resultText: String(ans) }],
          finalText: String(ans),
        },
      });
    }
    case 'frac_dec_terminating':
      return attachPrior(generateTerminatingFracDec(rng));
    case 'biz_tip_discount':
      return attachPrior(STRATEGY_MAP.biz_margin_r72.generatePracticeProblem(rng, 0));
    case 'biz_margin_markup':
      return attachPrior(STRATEGY_MAP.biz_margin_r72.generatePracticeProblem(rng, 1));
    // Audit patch: constrain Rule of 72 divisors to clean integer outcomes r in {2,3,4,6,8,9,12,18,24}
    case 'biz_rule_72': {
      const r = pick([2, 3, 4, 6, 8, 9, 12, 18, 24], rng);
      const yrs = 72 / r;
      return attachPrior({
        id: makeProblemId('r72', rng),
        operation: 'workplace',
        prompt: `Double at ${r}%/yr = ? yrs`,
        expectedAnswer: yrs,
        expectedText: String(yrs),
        operands: [72, r],
        decimalPlaces: 0,
        allowNegative: false,
        unitLabel: 'yrs',
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'biz_margin_r72',
        workedSolution: {
          strategyId: 'biz_margin_r72',
          strategyTitle: 'Rule of 72',
          steps: [{ expression: `72 ÷ ${r}`, note: 'Doubling years ≈ 72 ÷ rate%', resultText: `${yrs} yrs` }],
          finalText: `${yrs} yrs`,
        },
      });
    }
    // T3: Parametric Reverse % Change (increases & decreases)
    case 'daily_pct_change': {
      const pct = pick([10, 12, 15, 20, 25, 30, 35, 40, 50, 60], rng);
      const step =
        pct % 25 === 0 ? 4
        : pct % 20 === 0 ? 5
        : pct % 10 === 0 ? 10
        : pct % 5 === 0 ? 20
        : 25;
      const multMin = Math.max(1, Math.ceil(20 / step));
      const multMax = Math.max(multMin, Math.floor(400 / step));
      const from = ri(multMin, multMax, rng) * step;
      const isIncrease = rng() < 0.55;
      const delta = Math.round((from * pct) / 100);
      const to = isIncrease ? from + delta : Math.max(1, from - delta);
      const sign = isIncrease ? '+' : '−';
      return attachPrior({
        id: makeProblemId('dpc', rng),
        operation: 'pct',
        prompt: `${from} → ${to} (${sign}?%)`,
        expectedAnswer: pct,
        expectedText: String(pct),
        operands: [from, to],
        decimalPlaces: 0,
        allowNegative: false,
        unitLabel: '%',
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Delta ÷ Base',
          steps: [
            { expression: `${to} − ${from}`, note: 'Find change', resultText: `${sign}${delta}` },
            { expression: `${delta}/${from} × 100%`, note: 'Divide change by starting value', resultText: `${pct}%` },
          ],
          finalText: `${pct}%`,
        },
      });
    }
    // NEW T3: Powers of 2 & Small Cubes
    case 'comp_powers_cubes': {
      const table: Array<[string, number, string]> = [
        ['2⁵', 32, 'Double 16'], ['2⁶', 64, 'Double 32'], ['2⁷', 128, 'Double 64'],
        ['2⁸', 256, 'Byte capacity (16²)'], ['2⁹', 512, 'Double 256'], ['2¹⁰', 1024, '1 KB anchor'],
        ['3³', 27, '9 × 3'], ['4³', 64, '16 × 4'], ['5³', 125, '25 × 5'],
        ['6³', 216, '36 × 6'], ['7³', 343, '49 × 7'], ['8³', 512, '2⁹ = 512'],
        ['9³', 729, '81 × 9'], ['11³', 1331, 'Pascal row 1-3-3-1'], ['12³', 1728, 'Gross dozen (144×12)'],
      ];
      const [label, val, hint] = pick(table, rng);
      return attachPrior({
        id: makeProblemId('cpc', rng),
        operation: 'power',
        prompt: label,
        expectedAnswer: val,
        expectedText: String(val),
        operands: [val],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier: 3,
        recommendedStrategyId: 'comp_shortcut',
        workedSolution: {
          strategyId: 'comp_shortcut',
          strategyTitle: 'Power & Cube Anchor',
          steps: [{ expression: label, note: hint, resultText: String(val) }],
          finalText: String(val),
        },
      });
    }
    // T3: Perfect Square Roots (27 roots inverting both sq_11_30 and sq_ending_5)
    case 'comp_sqrt_perfect': {
      const root = pick([
        11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
        21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
        35, 45, 55, 65, 75, 85, 95,
      ], rng);
      const sq = root * root;
      return attachPrior({
        id: makeProblemId('csq', rng),
        operation: 'sqrt',
        prompt: `√${fmtNumComma(sq)}`,
        expectedAnswer: root,
        expectedText: String(root),
        operands: [sq],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'sq_anchors',
        workedSolution: {
          strategyId: 'sq_anchors',
          strategyTitle: 'Bound + Last Digit',
          steps: [
            { expression: `${Math.floor(root / 10) * 10}² ≤ ${fmtNumComma(sq)} ≤ ${(Math.floor(root / 10) + 1) * 10}²`, note: 'Locate tens bracket', resultText: `${Math.floor(root / 10)}x` },
            { expression: `Last digit of ${fmtNumComma(sq)} is ${sq % 10}`, note: `Matches ${root}²`, resultText: String(root) },
          ],
          finalText: String(root),
        },
      });
    }
    // NEW T3: 2-Step Working Memory Chain Ops
    case 'comp_chain_ops': {
      const kind = ri(0, 2, rng);
      if (kind === 0) {
        const a = ri(4, 12, rng);
        const b = ri(4, 12, rng);
        const c = ri(11, 39, rng);
        const ans = a * b + c;
        return attachPrior({
          id: makeProblemId('cco', rng),
          operation: 'chain',
          prompt: `${a} × ${b} + ${c}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [a, b, c],
          decimalPlaces: 0,
          allowNegative: false,
          skillTags: [tag],
          tier: 3,
          recommendedStrategyId: 'comp_shortcut',
          workedSolution: {
            strategyId: 'comp_shortcut',
            strategyTitle: 'Hold Product, Then Add',
            steps: [
              { expression: `${a} × ${b}`, note: 'Hold first result', resultText: String(a * b) },
              { expression: `${a * b} + ${c}`, note: 'Add left-to-right', resultText: String(ans) },
            ],
            finalText: String(ans),
          },
        });
      }
      if (kind === 1) {
        const a = ri(6, 15, rng);
        const b = ri(4, 9, rng);
        const prod = a * b;
        const c = ri(7, Math.max(8, Math.min(35, prod - 5)), rng);
        const ans = prod - c;
        return attachPrior({
          id: makeProblemId('ccs', rng),
          operation: 'chain',
          prompt: `${a} × ${b} − ${c}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [a, b, c],
          decimalPlaces: 0,
          allowNegative: false,
          skillTags: [tag],
          tier: 3,
          recommendedStrategyId: 'comp_shortcut',
          workedSolution: {
            strategyId: 'comp_shortcut',
            strategyTitle: 'Hold Product, Then Subtract',
            steps: [
              { expression: `${a} × ${b}`, note: 'Hold first result', resultText: String(prod) },
              { expression: `${prod} − ${c}`, note: 'Subtract cleanly', resultText: String(ans) },
            ],
            finalText: String(ans),
          },
        });
      }
      const d = pick([3, 4, 5, 6, 8], rng);
      const q = ri(8, 28, rng);
      const total = d * q;
      const a = ri(12, total - 12, rng);
      const b = total - a;
      return attachPrior({
        id: makeProblemId('ccd', rng),
        operation: 'chain',
        prompt: `(${a} + ${b}) ÷ ${d}`,
        expectedAnswer: q,
        expectedText: String(q),
        operands: [a, b, d],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier: 3,
        recommendedStrategyId: 'comp_shortcut',
        workedSolution: {
          strategyId: 'comp_shortcut',
          strategyTitle: 'Combine First, Then Divide',
          steps: [
            { expression: `${a} + ${b}`, note: 'Sum inside parentheses', resultText: String(total) },
            { expression: `${total} ÷ ${d}`, note: 'Divide cleanly', resultText: String(q) },
          ],
          finalText: String(q),
        },
      });
    }
    // T3: Difference of Squares Shortcut (m - d)(m + d) = m^2 - d^2
    case 'comp_diff_squares': {
      const mid = pick([20, 30, 40, 50, 60, 70, 80, 90, 25, 35, 45], rng);
      const d = ri(1, 4, rng);
      const [pA, pB] = maybeSwap(mid + d, mid - d, rng);
      const ans = mid * mid - d * d;
      return attachPrior({
        id: makeProblemId('cds', rng),
        operation: 'mul',
        prompt: `${pA} × ${pB}`,
        expectedAnswer: ans,
        expectedText: String(ans),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'comp_shortcut',
        workedSolution: {
          strategyId: 'comp_shortcut',
          strategyTitle: 'Difference of Squares',
          steps: [
            { expression: `(${mid} + ${d})(${mid} − ${d})`, note: `Symmetric around ${mid}`, resultText: `${mid}² − ${d}²` },
            { expression: `${fmtNumComma(mid * mid)} − ${d * d}`, note: 'Subtract small square', resultText: fmtNumComma(ans) },
          ],
          finalText: fmtNumComma(ans),
        },
      });
    }
    case 'mul_l2r_3x2':
      return attachPrior(STRATEGY_MAP.mul_l2r_3x2.generatePracticeProblem(rng, 1));
    case 'div_6x2_chunk': {
      const d = ri(14, 89, rng);
      const qMin = Math.ceil(100_000 / d);
      const qMax = Math.min(9999, Math.floor(999_999 / d));
      const q = ri(qMin, Math.max(qMin, qMax), rng);
      return attachPrior({
        id: makeProblemId('d62', rng),
        operation: 'div',
        prompt: `${fmtNumComma(d * q)} ÷ ${d}`,
        expectedAnswer: q,
        expectedText: String(q),
        operands: [d * q, d],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'div_chunking',
      });
    }
    case 'pct_messy': {
      const pct = ri(11, 89, rng);
      const base = ri(115, 785, rng);
      const ans = scaleDecimal((pct * base) / 100, 2);
      return attachPrior({
        id: makeProblemId('pctm', rng),
        operation: 'pct',
        prompt: `${pct}% of ${base}`,
        expectedAnswer: ans,
        expectedText: fmtNum(ans),
        operands: [pct, base],
        decimalPlaces: 2,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'pct_anchor_split',
      });
    }
  }
}

/**
 * Generates a problem avoiding literal prompt collisions within a sliding session window.
 */
export function generateDistinctProblemForTag(
  tag: SkillTag,
  rng: () => number,
  recentPromptKeys: readonly string[],
  maxRetries: number = 5
): Problem {
  const seen = new Set(recentPromptKeys);
  let prob = generateProblemForTag(tag, rng);
  for (let i = 0; i < maxRetries; i++) {
    const key = `${tag}::${prob.prompt}`;
    if (!seen.has(key)) return prob;
    prob = generateProblemForTag(tag, rng);
  }
  return prob;
}

export function getStrategyRecommendationLabel(id: StrategyId): string {
  return STRATEGY_MAP[id]?.title ?? id;
}
