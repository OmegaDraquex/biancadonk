import { SKILL_TIERS, computeProblemPriorMs } from './adaptive';
import { STRATEGY_MAP } from './strategies';
import type {
  DifficultyTier,
  Problem,
  SkillTag,
  StrategyId,
} from './types';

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

function buildFactMul(a: number, b: number, rng: () => number): Problem {
  const hard = (a >= 6 && a <= 9) || (b >= 6 && b <= 9) || a >= 11 || b >= 11;
  const tag: SkillTag = hard ? 'mul_fact_hard' : 'mul_fact_easy';
  return {
    id: makeProblemId('fact_m', rng),
    operation: 'mul',
    prompt: `${a} × ${b}`,
    expectedAnswer: a * b,
    expectedText: String(a * b),
    operands: [a, b],
    decimalPlaces: 0,
    allowNegative: false,
    skillTags: [tag],
    tier: 1,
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
      tier: 3,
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
      decimalPlaces: 0,
      allowNegative: false,
      skillTags: ['frac_dec_terminating'],
      tier: 3,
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
    decimalPlaces: Number.isInteger(ans) ? 0 : 2,
    allowNegative: false,
    skillTags: ['frac_dec_terminating'],
    tier: 3,
    recommendedStrategyId: 'mul_halve_double',
  };
}

/**
 * Generates a pure-numeric problem targeting any of the 45 endless SkillTags.
 * Enforces all curriculum audit patches (single-unit time math, split change,
 * pure reverse % change, exact Rule of 72 divisors).
 */
export function generateProblemForTag(tag: SkillTag, rng: () => number): Problem {
  const tier: DifficultyTier = SKILL_TIERS[tag];

  switch (tag) {
    case 'add_2d_nocarr': {
      const a1 = ri(1, 7, rng);
      const a0 = ri(1, 6, rng);
      const b1 = ri(1, 8 - a1, rng);
      const b0 = ri(1, 9 - a0, rng);
      const a = a1 * 10 + a0;
      const b = b1 * 10 + b0;
      return attachPrior({
        id: makeProblemId('a2n', rng),
        operation: 'add',
        prompt: `${a} + ${b}`,
        expectedAnswer: a + b,
        expectedText: String(a + b),
        operands: [a, b],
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
      return attachPrior({
        id: makeProblemId('a2c', rng),
        operation: 'add',
        prompt: `${a} + ${b}`,
        expectedAnswer: a + b,
        expectedText: String(a + b),
        operands: [a, b],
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
      const b = ri(2, 10, rng);
      return attachPrior(buildFactMul(a, b, rng));
    }
    case 'mul_fact_hard': {
      const a = pick([6, 7, 8, 9, 11, 12], rng);
      const b = pick([6, 7, 8, 9, 11, 12, 3, 4], rng);
      return attachPrior(buildFactMul(a, b, rng));
    }
    case 'div_fact_inv': {
      const a = ri(2, 12, rng);
      const b = ri(2, 12, rng);
      return attachPrior(buildFactDiv(a, b, rng));
    }
    // NEW T1: Integer Making Change (complements to 100 / 50 / 1000)
    case 'daily_change_int': {
      const bill = pick([50, 100, 100, 100, 200], rng);
      const spent = ri(11, bill - 7, rng);
      const ans = bill - spent;
      return attachPrior({
        id: makeProblemId('dci', rng),
        operation: 'sub',
        prompt: `${bill} − ${spent}`,
        expectedAnswer: ans,
        expectedText: String(ans),
        operands: [bill, spent],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier: 1,
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Complement to Bill',
          steps: [
            { expression: `${spent} → ${Math.ceil(spent / 10) * 10}`, note: 'Bridge up to next ten', resultText: `+${Math.ceil(spent / 10) * 10 - spent}` },
            { expression: `${Math.ceil(spent / 10) * 10} → ${bill}`, note: 'Add remaining tens', resultText: `+${bill - Math.ceil(spent / 10) * 10}` },
          ],
          finalText: String(ans),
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
      const a = ri(23, 98, rng);
      const b = ri(3, 9, rng);
      return attachPrior({
        id: makeProblemId('m21', rng),
        operation: 'mul',
        prompt: `${a} × ${b}`,
        expectedAnswer: a * b,
        expectedText: String(a * b),
        operands: [a, b],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'mul_l2r_2x1',
      });
    }
    case 'mul_3x1_l2r': {
      const a = ri(112, 689, rng);
      const b = ri(3, 9, rng);
      return attachPrior({
        id: makeProblemId('m31', rng),
        operation: 'mul',
        prompt: `${a} × ${b}`,
        expectedAnswer: a * b,
        expectedText: String(a * b),
        operands: [a, b],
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
    // NEW T2: Split Checks & Unit Prices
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
          decimalPlaces: 0,
          allowNegative: false,
          unitLabel: '$/ea',
          skillTags: [tag],
          tier: 2,
          recommendedStrategyId: 'daily_practical',
          workedSolution: {
            strategyId: 'daily_practical',
            strategyTitle: 'Bill Split Chunking',
            steps: [
              { expression: `${total} ÷ ${people}`, note: 'Split into friendly multiples', resultText: String(each) },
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
        expectedText: fmtNum(unit),
        operands: [total, qty],
        decimalPlaces: 2,
        allowNegative: false,
        unitLabel: '$/ea',
        skillTags: [tag],
        tier: 2,
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Unit Price Halving',
          steps: [
            { expression: `${total.toFixed(2)} ÷ ${qty}`, note: 'Divide dollars, then cents', resultText: `$${unit.toFixed(2)}` },
          ],
          finalText: `$${fmtNum(unit)}`,
        },
      });
    }
    // NEW T2: Single-unit Time Math (explicit unitLabel per audit patch!)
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
          decimalPlaces: 0,
          allowNegative: false,
          unitLabel: 'min',
          skillTags: [tag],
          tier: 2,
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
          decimalPlaces: 0,
          allowNegative: false,
          unitLabel: 'min',
          skillTags: [tag],
          tier: 2,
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
        decimalPlaces: Number.isInteger(ans) ? 0 : 2,
        allowNegative: false,
        unitLabel: 'hrs',
        skillTags: [tag],
        tier: 2,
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
    // NEW T2: Scale & Zeroes
    case 'daily_scale_zeroes': {
      const kind = ri(0, 2, rng);
      if (kind === 0) {
        const a = ri(2, 9, rng) * pick([10, 100], rng);
        const b = ri(2, 9, rng) * pick([10, 100], rng);
        const ans = a * b;
        return attachPrior({
          id: makeProblemId('dsz', rng),
          operation: 'mul',
          prompt: `${a} × ${b}`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [a, b],
          decimalPlaces: 0,
          allowNegative: false,
          skillTags: [tag],
          tier: 2,
          recommendedStrategyId: 'daily_practical',
          workedSolution: {
            strategyId: 'daily_practical',
            strategyTitle: 'Strip & Restore Zeroes',
            steps: [
              { expression: `${String(a).replace(/0+$/, '')} × ${String(b).replace(/0+$/, '')}`, note: 'Multiply leading digits', resultText: String(Number(String(a).replace(/0+$/, '')) * Number(String(b).replace(/0+$/, ''))) },
              { expression: 'Append total zeroes', note: 'Count zeroes from both factors', resultText: String(ans) },
            ],
            finalText: String(ans),
          },
        });
      }
      if (kind === 1) {
        const monthly = pick([25, 45, 60, 75, 80, 120, 150, 250, 300], rng);
        const ans = monthly * 12;
        return attachPrior({
          id: makeProblemId('dsm', rng),
          operation: 'mul',
          prompt: `$${monthly}/mo × 12`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [monthly, 12],
          decimalPlaces: 0,
          allowNegative: false,
          unitLabel: '$/yr',
          skillTags: [tag],
          tier: 2,
          recommendedStrategyId: 'daily_practical',
          workedSolution: {
            strategyId: 'daily_practical',
            strategyTitle: '×10 + ×2 Annualize',
            steps: [
              { expression: `${monthly * 10} + ${monthly * 2}`, note: 'Ten months plus two months', resultText: String(ans) },
            ],
            finalText: `$${ans}/yr`,
          },
        });
      }
      const d = ri(2, 9, rng) * 10;
      const q = ri(2, 9, rng) * pick([10, 100], rng);
      const dividend = d * q;
      return attachPrior({
        id: makeProblemId('dsd', rng),
        operation: 'div',
        prompt: `${dividend} ÷ ${d}`,
        expectedAnswer: q,
        expectedText: String(q),
        operands: [dividend, d],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier: 2,
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Cancel Matching Zeroes',
          steps: [
            { expression: `${dividend / 10} ÷ ${d / 10}`, note: 'Cancel 1 zero from both sides', resultText: String(q) },
          ],
          finalText: String(q),
        },
      });
    }
    // NEW T2: Missing Operand (Quant reverse retrieval)
    case 'comp_missing_operand': {
      const kind = ri(0, 2, rng);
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
          tier: 2,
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
          tier: 2,
          recommendedStrategyId: 'sub_complement',
          workedSolution: {
            strategyId: 'sub_complement',
            strategyTitle: 'Count Up from Known Addend',
            steps: [{ expression: `${total} − ${b}`, note: 'Difference equals missing addend', resultText: String(ans) }],
            finalText: String(ans),
          },
        });
      }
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
        tier: 2,
        recommendedStrategyId: 'div_chunking',
        workedSolution: {
          strategyId: 'div_chunking',
          strategyTitle: 'Swap Divisor & Quotient',
          steps: [{ expression: `${dividend} ÷ ${q}`, note: 'Missing divisor = dividend ÷ quotient', resultText: String(d) }],
          finalText: String(d),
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
        decimalPlaces: Number.isInteger(pct) ? 0 : 2,
        allowNegative: false,
        unitLabel: '%',
        skillTags: [tag],
        tier: 2,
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
      const q = ri(25, 220, rng);
      return attachPrior({
        id: makeProblemId('d42', rng),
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
    case 'dec_add_sub': {
      const aInt = ri(125, 995, rng);
      const bInt = ri(45, 785, rng);
      const isAdd = rng() < 0.55;
      const a = scaleDecimal(aInt / 100, 2);
      const b = scaleDecimal(bInt / 100, 2);
      const ans = isAdd ? scaleDecimal((aInt + bInt) / 100, 2) : scaleDecimal((aInt - bInt) / 100, 2);
      return attachPrior({
        id: makeProblemId('das', rng),
        operation: isAdd ? 'add' : 'sub',
        prompt: isAdd ? `${a.toFixed(2)} + ${b.toFixed(2)}` : `${a.toFixed(2)} − ${b.toFixed(2)}`,
        expectedAnswer: ans,
        expectedText: fmtNum(ans),
        operands: [a, b],
        decimalPlaces: 2,
        allowNegative: ans < 0,
        skillTags: [tag],
        tier,
        recommendedStrategyId: isAdd ? 'add_l2r' : 'sub_complement',
      });
    }
    case 'dec_mul_div': {
      if (rng() < 0.65) {
        const aInt = ri(11, 95, rng);
        const bInt = ri(12, 85, rng);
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
        decimalPlaces: 1,
        allowNegative: false,
        skillTags: [tag],
        tier,
        recommendedStrategyId: 'div_chunking',
      });
    }
    case 'neg_signed': {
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
        tier: 3,
        recommendedStrategyId: 'biz_margin_r72',
        workedSolution: {
          strategyId: 'biz_margin_r72',
          strategyTitle: 'Rule of 72',
          steps: [{ expression: `72 ÷ ${r}`, note: 'Doubling years ≈ 72 ÷ rate%', resultText: `${yrs} yrs` }],
          finalText: `${yrs} yrs`,
        },
      });
    }
    // NEW T3: Pure Reverse % Change (deduplicated from biz_tip_discount!)
    case 'daily_pct_change': {
      const cases: Array<[number, number, number]> = [
        [40, 50, 25], [50, 60, 20], [80, 100, 25], [200, 230, 15],
        [50, 75, 50], [40, 48, 20], [80, 92, 15], [60, 69, 15],
        [100, 135, 35], [120, 150, 25], [25, 30, 20], [200, 224, 12],
        [50, 65, 30], [80, 112, 40], [40, 54, 35], [60, 78, 30],
        [250, 300, 20], [160, 200, 25],
      ];
      const [from, to, pct] = pick(cases, rng);
      const diff = to - from;
      return attachPrior({
        id: makeProblemId('dpc', rng),
        operation: 'pct',
        prompt: `${from} → ${to} (+?%)`,
        expectedAnswer: pct,
        expectedText: String(pct),
        operands: [from, to],
        decimalPlaces: 0,
        allowNegative: false,
        unitLabel: '%',
        skillTags: [tag],
        tier: 3,
        recommendedStrategyId: 'daily_practical',
        workedSolution: {
          strategyId: 'daily_practical',
          strategyTitle: 'Delta ÷ Base',
          steps: [
            { expression: `${to} − ${from}`, note: 'Find change', resultText: `+${diff}` },
            { expression: `${diff} ÷ ${from} × 100%`, note: 'Divide change by starting value', resultText: `${pct}%` },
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
    // NEW T3: Perfect Square Roots (gated behind sq_11_30 / sq_ending_5)
    case 'comp_sqrt_perfect': {
      const root = pick([11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 25, 35, 45], rng);
      const sq = root * root;
      return attachPrior({
        id: makeProblemId('csq', rng),
        operation: 'sqrt',
        prompt: `√${sq}`,
        expectedAnswer: root,
        expectedText: String(root),
        operands: [sq],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier: 3,
        recommendedStrategyId: 'sq_anchors',
        workedSolution: {
          strategyId: 'sq_anchors',
          strategyTitle: 'Bound + Last Digit',
          steps: [
            { expression: `${Math.floor(root / 10) * 10}² ≤ ${sq} ≤ ${(Math.floor(root / 10) + 1) * 10}²`, note: 'Locate tens bracket', resultText: `${Math.floor(root / 10)}x` },
            { expression: `Last digit of ${sq} is ${sq % 10}`, note: `Matches ${root}²`, resultText: String(root) },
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
    // NEW T3: Difference of Squares Shortcut (m - d)(m + d) = m^2 - d^2
    case 'comp_diff_squares': {
      const mid = pick([20, 30, 40, 50, 60, 70, 80, 90, 25, 35, 45], rng);
      const d = ri(1, 4, rng);
      const a = mid + d;
      const b = mid - d;
      const ans = mid * mid - d * d;
      return attachPrior({
        id: makeProblemId('cds', rng),
        operation: 'mul',
        prompt: `${a} × ${b}`,
        expectedAnswer: ans,
        expectedText: String(ans),
        operands: [a, b],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier: 3,
        recommendedStrategyId: 'comp_shortcut',
        workedSolution: {
          strategyId: 'comp_shortcut',
          strategyTitle: 'Difference of Squares',
          steps: [
            { expression: `(${mid} + ${d})(${mid} − ${d})`, note: `Symmetric around ${mid}`, resultText: `${mid}² − ${d}²` },
            { expression: `${mid * mid} − ${d * d}`, note: 'Subtract small square', resultText: String(ans) },
          ],
          finalText: String(ans),
        },
      });
    }
    case 'mul_l2r_3x2':
      return attachPrior(STRATEGY_MAP.mul_l2r_3x2.generatePracticeProblem(rng, 1));
    case 'div_6x2_chunk': {
      const d = ri(14, 89, rng);
      const qMin = Math.ceil(100_000 / d);
      const qMax = Math.floor(990_000 / d);
      const q = ri(qMin, Math.max(qMin, qMax), rng);
      return attachPrior({
        id: makeProblemId('d62', rng),
        operation: 'div',
        prompt: `${d * q} ÷ ${d}`,
        expectedAnswer: q,
        expectedText: String(q),
        operands: [d * q, d],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [tag],
        tier: 4,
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
        tier: 4,
        recommendedStrategyId: 'pct_anchor_split',
      });
    }
  }
}

export function getStrategyRecommendationLabel(id: StrategyId): string {
  return STRATEGY_MAP[id]?.title ?? id;
}
