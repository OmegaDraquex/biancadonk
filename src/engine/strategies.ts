import type {
  Problem,
  SkillTag,
  StrategyId,
  StrategyModule,
  WorkedSolution,
  WorkedStep,
} from './types';

export interface StrategyCard {
  id: StrategyId;
  module: StrategyModule;
  title: string;
  tagline: string;
  whyItWorks: string;
  examples: WorkedSolution[];
  skillTags: SkillTag[];
  generatePracticeProblem: (rng: () => number, idx: number) => Problem;
}

function ri(min: number, max: number, rng: () => number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function rdp(v: number, dp: number): number {
  const f = 10 ** dp;
  return Math.round((v + Number.EPSILON) * f) / f;
}

/**
 * Formats integers and decimals with US thousands commas on the integer part
 * (e.g. 25440 -> "25,440", 1234.5 -> "1,234.5", -1200 -> "-1,200").
 */
export function fmtNumComma(v: number): string {
  if (Object.is(v, -0)) return '0';
  const neg = v < 0;
  const abs = Math.abs(v);
  const str = Number.isInteger(abs) ? String(abs) : String(rdp(abs, 4));
  const [intPart, decPart] = str.split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}${withCommas}${decPart !== undefined ? `.${decPart}` : ''}`;
}

export function maybeSwap(a: number, b: number, rng: () => number): [number, number] {
  return rng() < 0.5 ? [b, a] : [a, b];
}

function countAdditionCarries(x: number, y: number): number {
  let carries = 0;
  let carry = 0;
  let a = Math.abs(Math.trunc(x));
  let b = Math.abs(Math.trunc(y));
  while (a > 0 || b > 0) {
    const s = (a % 10) + (b % 10) + carry;
    carry = s >= 10 ? 1 : 0;
    carries += carry;
    a = Math.floor(a / 10);
    b = Math.floor(b / 10);
  }
  return carries;
}

function countWithinRowMulCarries(a: number, d: number): number {
  let carries = 0;
  let carry = 0;
  let cur = Math.abs(Math.trunc(a));
  while (cur > 0) {
    const p = (cur % 10) * d + carry;
    carry = Math.floor(p / 10);
    if (carry > 0) carries += 1;
    cur = Math.floor(cur / 10);
  }
  return carries;
}

function rawMulDifficultyScore(a: number, b: number): number {
  const da = String(Math.abs(Math.trunc(a))).split('').map(Number);
  const db = String(Math.abs(Math.trunc(b))).split('').map(Number);
  let score = 0;

  for (const x of da) {
    if (x === 0) continue;
    for (const y of db) {
      if (y === 0) continue;
      if (x === 1 || y === 1) {
        score += 0.3;
      } else {
        score += x * y >= 10 ? 1.5 : 0.8;
        if (x >= 6 && y >= 6) score += 0.5;
      }
    }
  }

  let running = 0;
  for (let i = 0; i < db.length; i++) {
    const digit = db[i];
    if (digit === 0) continue;
    score += countWithinRowMulCarries(a, digit) * 0.5;
    const place = 10 ** (db.length - 1 - i);
    const term = Math.abs(Math.trunc(a)) * digit * place;
    score += countAdditionCarries(running, term) * 0.75;
    running += term;
  }
  return score;
}

/**
 * Symmetric multiplication difficulty score: invariant under operand swap (a, b) <-> (b, a).
 * Includes pairwise partial-product load, within-row carries, and between-row addition carries.
 */
export function mulDifficultyScore(a: number, b: number): number {
  return Math.min(rawMulDifficultyScore(a, b), rawMulDifficultyScore(b, a));
}

function hasInternalZero3(n: number): boolean {
  return n >= 100 && n <= 999 && Math.floor(n / 10) % 10 === 0;
}

export function drawBandedMulPair(params: {
  aMin: number;
  aMax: number;
  bMin: number;
  bMax: number;
  minScore: number;
  maxScore: number;
  rng: () => number;
  banShortcuts?: boolean;
}): [number, number] {
  const { aMin, aMax, bMin, bMax, minScore, maxScore, rng, banShortcuts = false } = params;
  let fallback: [number, number] = [aMin, bMin];
  let bestDist = Infinity;
  const target = (minScore + maxScore) / 2;

  for (let attempt = 0; attempt < 40; attempt++) {
    const a = ri(aMin, aMax, rng);
    const b = ri(bMin, bMax, rng);

    if (a % 10 === 0 || b % 10 === 0) continue;
    if (hasInternalZero3(a) && rng() < 0.90) continue;
    if (banShortcuts) {
      if (a === 11 || b === 11 || a === 25 || b === 25) continue;
      const endsFiveOrOne = (x: number) => {
        const d = x % 10;
        return d === 5 || d === 1 || d === 9;
      };
      if ((endsFiveOrOne(a) || endsFiveOrOne(b)) && rng() < 0.70) continue;
    }

    const s = mulDifficultyScore(a, b);
    if (s >= minScore && s <= maxScore) {
      return [a, b];
    }
    const dist = Math.abs(s - target);
    if (dist < bestDist) {
      bestDist = dist;
      fallback = [a, b];
    }
  }
  return fallback;
}

function makeStratProblem(
  strategyId: StrategyId,
  idx: number,
  partial: Omit<Problem, 'id' | 'recommendedStrategyId'>
): Problem {
  return {
    id: `strat_${strategyId}_${idx}_${Math.floor(Math.random() * 1e5)}`,
    recommendedStrategyId: strategyId,
    ...partial,
  };
}

/**
 * Clean, deterministic left-to-right addition worked steps.
 */
export function buildL2rAddSteps(a: number, b: number): WorkedSolution {
  const sum = a + b;
  const steps: WorkedStep[] = [];
  if (b >= 100) {
    const h = Math.floor(b / 100) * 100;
    const t = Math.floor((b % 100) / 10) * 10;
    const o = b % 10;
    let cur = a;
    steps.push({ expression: `${fmtNumComma(cur)} + ${fmtNumComma(h)}`, note: 'Add hundreds first', resultText: fmtNumComma(cur + h) });
    cur += h;
    if (t > 0) {
      steps.push({ expression: `${fmtNumComma(cur)} + ${fmtNumComma(t)}`, note: 'Add tens next', resultText: fmtNumComma(cur + t) });
      cur += t;
    }
    if (o > 0) {
      steps.push({ expression: `${fmtNumComma(cur)} + ${fmtNumComma(o)}`, note: 'Finish with ones', resultText: fmtNumComma(cur + o) });
    }
  } else {
    const t = Math.floor(b / 10) * 10;
    const o = b % 10;
    if (t > 0) {
      steps.push({ expression: `${fmtNumComma(a)} + ${fmtNumComma(t)}`, note: 'Add tens first', resultText: fmtNumComma(a + t) });
    }
    if (o > 0 || t === 0) {
      steps.push({ expression: `${fmtNumComma(a + t)} + ${fmtNumComma(o)}`, note: 'Finish with ones', resultText: fmtNumComma(sum) });
    }
  }
  return {
    strategyId: 'add_l2r',
    strategyTitle: 'Left-to-Right Place Value',
    steps,
    finalText: fmtNumComma(sum),
  };
}

/**
 * Clean left-to-right subtraction worked steps.
 */
export function buildL2rSubSteps(a: number, b: number): WorkedSolution {
  const diff = a - b;
  const steps: WorkedStep[] = [];
  if (b >= 100) {
    const h = Math.floor(b / 100) * 100;
    const t = Math.floor((b % 100) / 10) * 10;
    const o = b % 10;
    let cur = a;
    steps.push({ expression: `${fmtNumComma(cur)} − ${fmtNumComma(h)}`, note: 'Subtract hundreds first', resultText: fmtNumComma(cur - h) });
    cur -= h;
    if (t > 0) {
      steps.push({ expression: `${fmtNumComma(cur)} − ${fmtNumComma(t)}`, note: 'Subtract tens', resultText: fmtNumComma(cur - t) });
      cur -= t;
    }
    if (o > 0) {
      steps.push({ expression: `${fmtNumComma(cur)} − ${fmtNumComma(o)}`, note: 'Subtract ones', resultText: fmtNumComma(diff) });
    }
  } else {
    const t = Math.floor(b / 10) * 10;
    const o = b % 10;
    if (t > 0) {
      steps.push({ expression: `${fmtNumComma(a)} − ${fmtNumComma(t)}`, note: 'Subtract tens first', resultText: fmtNumComma(a - t) });
    }
    steps.push({ expression: `${fmtNumComma(a - t)} − ${fmtNumComma(o)}`, note: 'Finish with ones', resultText: fmtNumComma(diff) });
  }
  return {
    strategyId: 'sub_complement',
    strategyTitle: 'Left-to-Right Subtraction',
    steps,
    finalText: fmtNumComma(diff),
  };
}

/**
 * Clean left-to-right distributive multiplication (splits smaller factor) with optional sub-chunk breakdown.
 */
export function buildL2rMulSteps(a: number, b: number, strategyId: StrategyId = 'mul_l2r_2x1'): WorkedSolution {
  const prod = a * b;
  // Prefer splitting the smaller factor if >= 10, otherwise the larger
  const [keep, split] = a >= b ? [a, b] : [b, a];
  const steps: WorkedStep[] = [];
  let breakdownSteps: WorkedStep[] | undefined;

  if (split < 10) {
    if (keep >= 100) {
      const h = Math.floor(keep / 100) * 100;
      const t = Math.floor((keep % 100) / 10) * 10;
      const o = keep % 10;
      const p1 = h * split;
      const p2 = t * split;
      const p3 = o * split;
      steps.push({ expression: `${fmtNumComma(h)} × ${split}`, note: 'Hundreds partial product', resultText: fmtNumComma(p1) });
      if (t > 0) steps.push({ expression: `${fmtNumComma(t)} × ${split}`, note: 'Tens partial product', resultText: `${fmtNumComma(p2)} (running ${fmtNumComma(p1 + p2)})` });
      if (o > 0) steps.push({ expression: `${o} × ${split}`, note: 'Ones partial product', resultText: `${fmtNumComma(p3)} → ${fmtNumComma(prod)}` });
    } else {
      const t = Math.floor(keep / 10) * 10;
      const o = keep % 10;
      const p1 = t * split;
      const p2 = o * split;
      if (t > 0) steps.push({ expression: `${t} × ${split}`, note: 'Tens partial product', resultText: fmtNumComma(p1) });
      if (o > 0) steps.push({ expression: `${o} × ${split}`, note: 'Add ones partial product', resultText: `${fmtNumComma(p2)} → ${fmtNumComma(prod)}` });
    }
  } else {
    const tens = Math.floor(split / 10) * 10;
    const ones = split % 10;
    const p1 = keep * tens;
    const p2 = keep * ones;
    steps.push({ expression: `${fmtNumComma(keep)} × ${tens}`, note: `Split ${split} → tens chunk`, resultText: fmtNumComma(p1) });
    if (ones > 0) {
      steps.push({ expression: `${fmtNumComma(keep)} × ${ones}`, note: 'Ones chunk', resultText: fmtNumComma(p2) });
      steps.push({ expression: `${fmtNumComma(p1)} + ${fmtNumComma(p2)}`, note: 'Combine partial products', resultText: fmtNumComma(prod) });
    }

    // Build granular place-value breakdown for the Show breakdown toggle
    const bSteps: WorkedStep[] = [];
    const kParts: number[] = [];
    if (keep >= 100) {
      kParts.push(Math.floor(keep / 100) * 100);
      const t = Math.floor((keep % 100) / 10) * 10;
      if (t > 0) kParts.push(t);
    } else {
      kParts.push(Math.floor(keep / 10) * 10);
    }
    if (keep % 10 > 0) kParts.push(keep % 10);

    if (kParts.length >= 2) {
      bSteps.push({
        expression: kParts.map((k) => `${fmtNumComma(k)} × ${tens}`).join(' + '),
        note: `= ${kParts.map((k) => fmtNumComma(k * tens)).join(' + ')}`,
        resultText: fmtNumComma(p1),
      });
      if (ones > 0) {
        bSteps.push({
          expression: kParts.map((k) => `${fmtNumComma(k)} × ${ones}`).join(' + '),
          note: `= ${kParts.map((k) => fmtNumComma(k * ones)).join(' + ')}`,
          resultText: fmtNumComma(p2),
        });
      }
      breakdownSteps = bSteps;
    }
  }
  return {
    strategyId,
    strategyTitle: strategyId === 'mul_l2r_3x2' ? `Left-to-right · Split ${split}` : strategyId === 'mul_dist_2x2' ? `Distributive 2×2 · Split ${split}` : 'Left-to-Right Multiplication',
    steps,
    breakdownSteps,
    finalText: fmtNumComma(prod),
  };
}

/**
 * Clean left-to-right chunking division (supports exact integer quotients up to 6÷2).
 */
export function buildChunkDivSteps(dividend: number, divisor: number): WorkedSolution {
  const quotient = dividend / divisor;
  const steps: WorkedStep[] = [];
  let rem = dividend;
  let acc = 0;
  const powers = [10000, 1000, 100, 10, 1];
  for (const p of powers) {
    if (rem >= divisor * p) {
      const digit = Math.floor(rem / (divisor * p));
      const chunkQ = digit * p;
      const chunkVal = chunkQ * divisor;
      rem -= chunkVal;
      acc += chunkQ;
      steps.push({
        expression: `${fmtNumComma(chunkVal)} ÷ ${fmtNumComma(divisor)}`,
        note: `Take out ${fmtNumComma(chunkQ)} × ${fmtNumComma(divisor)} (rem ${fmtNumComma(rem)})`,
        resultText: `+${fmtNumComma(chunkQ)} (total ${fmtNumComma(acc)})`,
      });
    }
  }
  if (steps.length === 0) {
    steps.push({ expression: `${fmtNumComma(dividend)} ÷ ${fmtNumComma(divisor)}`, note: 'Direct division', resultText: fmtNumComma(quotient) });
  }
  return {
    strategyId: 'div_chunking',
    strategyTitle: 'Chunking Division',
    steps,
    finalText: fmtNumComma(quotient),
  };
}

/**
 * Builds anchor percentage steps using 50%, 25%, 10%, 5%, 2%, 1%.
 */
export function buildPctAnchorSteps(pct: number, base: number): WorkedSolution {
  const ans = rdp((pct * base) / 100, 2);
  const steps: WorkedStep[] = [];
  const ten = rdp(base * 0.1, 2);
  const one = rdp(base * 0.01, 2);
  if (pct === 95 || pct === 98 || pct === 99) {
    const diff = 100 - pct;
    const subAmt = rdp((diff * base) / 100, 2);
    steps.push({ expression: `${diff}% of ${fmtNumComma(base)}`, note: `Use complement 100% − ${diff}%`, resultText: fmtNumComma(subAmt) });
    steps.push({ expression: `${fmtNumComma(base)} − ${fmtNumComma(subAmt)}`, note: 'Subtract from whole', resultText: fmtNumComma(ans) });
  } else {
    const tens = Math.floor(pct / 10);
    const rem = pct % 10;
    let running = 0;
    if (tens > 0) {
      const v = rdp(tens * ten, 2);
      running = rdp(running + v, 2);
      steps.push({ expression: `${tens * 10}% of ${fmtNumComma(base)}`, note: `${tens} × 10% (${fmtNumComma(ten)})`, resultText: fmtNumComma(v) });
    }
    if (rem >= 5) {
      const five = rdp(base * 0.05, 2);
      running = rdp(running + five, 2);
      steps.push({ expression: `5% of ${fmtNumComma(base)}`, note: `Half of 10% (${fmtNumComma(ten)})`, resultText: `+${fmtNumComma(five)} = ${fmtNumComma(running)}` });
      const rest = rem - 5;
      if (rest > 0) {
        const rv = rdp(rest * one, 2);
        running = rdp(running + rv, 2);
        steps.push({ expression: `${rest}% of ${fmtNumComma(base)}`, note: `${rest} × 1% (${fmtNumComma(one)})`, resultText: `+${fmtNumComma(rv)} = ${fmtNumComma(running)}` });
      }
    } else if (rem > 0) {
      const rv = rdp(rem * one, 2);
      steps.push({ expression: `${rem}% of ${fmtNumComma(base)}`, note: `${rem} × 1% (${fmtNumComma(one)})`, resultText: `+${fmtNumComma(rv)} = ${fmtNumComma(ans)}` });
    }
  }
  return {
    strategyId: 'pct_anchor_split',
    strategyTitle: 'Anchor Percentage Decomposition',
    steps,
    finalText: fmtNumComma(ans),
  };
}

export const STRATEGIES: StrategyCard[] = [
  {
    id: 'add_l2r',
    module: 'Add & Sub',
    title: 'Left-to-Right Place Value',
    tagline: 'Hundreds → tens → ones (lock magnitude first)',
    whyItWorks: 'Addition is associative: splitting the second addend by place value keeps only one running total in working memory and eliminates right-to-left carries.',
    skillTags: ['add_2d_carry', 'add_3d_l2r'],
    examples: [buildL2rAddSteps(368, 245), buildL2rAddSteps(476, 158)],
    generatePracticeProblem: (rng, idx) => {
      const a0 = ri(124, 689, rng);
      const b0 = ri(115, 398, rng);
      const [pA, pB] = maybeSwap(a0, b0, rng);
      return makeStratProblem('add_l2r', idx, {
        operation: 'add',
        prompt: `${pA} + ${pB}`,
        expectedAnswer: a0 + b0,
        expectedText: String(a0 + b0),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['add_3d_l2r'],
        tier: 2,
        workedSolution: buildL2rAddSteps(pA, pB),
      });
    },
  },
  {
    id: 'add_round_comp',
    module: 'Add & Sub',
    title: 'Rounding & Compensation',
    tagline: 'Shift to a round anchor, then compensate',
    whyItWorks: '(a + δ) + (b − δ) = a + b. Adding 1–3 to reach a multiple of 10 or 100 collapses carry chains into one trivial adjustment.',
    skillTags: ['add_round_comp'],
    examples: [
      {
        strategyId: 'add_round_comp',
        strategyTitle: 'Rounding & Compensation',
        steps: [
          { expression: '48 + 27 = (48 + 2) + (27 − 2)', note: 'Round 48 up to 50', resultText: '50 + 25' },
          { expression: '50 + 25', note: 'Clean sum', resultText: '75' },
        ],
        finalText: '75',
      },
      {
        strategyId: 'add_round_comp',
        strategyTitle: 'Rounding & Compensation',
        steps: [
          { expression: '396 + 178 = (396 + 4) + (178 − 4)', note: 'Round 396 up to 400', resultText: '400 + 174' },
          { expression: '400 + 174', note: 'Clean sum', resultText: '574' },
        ],
        finalText: '574',
      },
    ],
    generatePracticeProblem: (rng, idx) => {
      const base = pick([40, 50, 60, 70, 80, 90, 100, 200, 300, 400], rng);
      const delta = ri(1, 3, rng);
      const roundUp = rng() < 0.70;
      const anchorOperand = roundUp ? base - delta : base + delta;
      const other = ri(24, 189, rng);
      const [pA, pB] = maybeSwap(anchorOperand, other, rng);
      const sum = anchorOperand + other;
      const adjOther = roundUp ? other - delta : other + delta;
      return makeStratProblem('add_round_comp', idx, {
        operation: 'add',
        prompt: `${pA} + ${pB}`,
        expectedAnswer: sum,
        expectedText: String(sum),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['add_round_comp'],
        tier: 2,
        workedSolution: {
          strategyId: 'add_round_comp',
          strategyTitle: 'Rounding & Compensation',
          steps: [
            {
              expression: `${anchorOperand} ${roundUp ? '+' : '−'} ${delta} → ${base}`,
              note: roundUp ? `Subtract ${delta} from ${other}` : `Add ${delta} to ${other}`,
              resultText: `${base} + ${adjOther}`,
            },
            {
              expression: `${base} + ${adjOther}`,
              note: 'Add rounded anchor',
              resultText: fmtNumComma(sum),
            },
          ],
          finalText: fmtNumComma(sum),
        },
      });
    },
  },
  {
    id: 'sub_complement',
    module: 'Add & Sub',
    title: 'Counting Up & Complementing',
    tagline: 'Round subtrahend or jump forward to target',
    whyItWorks: 'a − b is the distance from b to a. Subtracting a round multiple and adding back the overshoot removes borrowing completely.',
    skillTags: ['sub_2d_borrow', 'sub_complement'],
    examples: [
      {
        strategyId: 'sub_complement',
        strategyTitle: 'Counting Up & Complementing',
        steps: [
          { expression: '83 − 40', note: 'Round 39 up to 40', resultText: '43' },
          { expression: '43 + 1', note: 'Add back the extra 1 subtracted', resultText: '44' },
        ],
        finalText: '44',
      },
      {
        strategyId: 'sub_complement',
        strategyTitle: 'Counting Up & Complementing',
        steps: [
          { expression: '1000 − 638', note: 'Each digit to 9, last to 10', resultText: '(9−6)(9−3)(10−8)' },
          { expression: 'Complement digits', note: 'Read left to right', resultText: '362' },
        ],
        finalText: '362',
      },
    ],
    generatePracticeProblem: (rng, idx) => {
      const useRound = rng() < 0.6;
      if (useRound) {
        const roundSub = pick([20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300], rng);
        const delta = ri(1, 3, rng);
        const b = roundSub - delta;
        const a = b + ri(18, 95, rng);
        return makeStratProblem('sub_complement', idx, {
          operation: 'sub',
          prompt: `${a} − ${b}`,
          expectedAnswer: a - b,
          expectedText: String(a - b),
          operands: [a, b],
          decimalPlaces: 0,
          allowNegative: false,
          skillTags: ['sub_complement'],
          tier: 2,
          workedSolution: {
            strategyId: 'sub_complement',
            strategyTitle: 'Rounding Subtrahend',
            steps: [
              { expression: `${a} − ${roundSub}`, note: `Round ${b} up by ${delta}`, resultText: fmtNumComma(a - roundSub) },
              { expression: `${a - roundSub} + ${delta}`, note: 'Add back overshoot', resultText: fmtNumComma(a - b) },
            ],
            finalText: fmtNumComma(a - b),
          },
        });
      }
      const b = ri(124, 889, rng);
      return makeStratProblem('sub_complement', idx, {
        operation: 'sub',
        prompt: `1000 − ${b}`,
        expectedAnswer: 1000 - b,
        expectedText: String(1000 - b),
        operands: [1000, b],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['sub_complement'],
        tier: 2,
        workedSolution: {
          strategyId: 'sub_complement',
          strategyTitle: 'Complement to 1,000',
          steps: [
            { expression: '9s complement + 1 on last digit', note: 'Find distance from b to 1000', resultText: String(1000 - b) },
          ],
          finalText: String(1000 - b),
        },
      });
    },
  },
  {
    id: 'mul_l2r_2x1',
    module: 'Multiplication Core',
    title: 'Left-to-Right 2×1 & 3×1',
    tagline: 'Distribute from leading place value down',
    whyItWorks: '(10t + o) × k = 10tk + ok. Computing the large partial product first anchors the magnitude immediately.',
    skillTags: ['mul_2x1_l2r', 'mul_3x1_l2r'],
    examples: [buildL2rMulSteps(47, 6), buildL2rMulSteps(324, 7)],
    generatePracticeProblem: (rng, idx) => {
      const a = rng() < 0.65 ? ri(23, 97, rng) : ri(112, 489, rng);
      const b = ri(3, 9, rng);
      return makeStratProblem('mul_l2r_2x1', idx, {
        operation: 'mul',
        prompt: `${a} × ${b}`,
        expectedAnswer: a * b,
        expectedText: String(a * b),
        operands: [a, b],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [a >= 100 ? 'mul_3x1_l2r' : 'mul_2x1_l2r'],
        tier: 2,
        workedSolution: buildL2rMulSteps(a, b, 'mul_l2r_2x1'),
      });
    },
  },
  {
    id: 'mul_halve_double',
    module: 'Multiplication Core',
    title: 'Halving & Doubling',
    tagline: 'Transform even × 5-ending into clean tens',
    whyItWorks: 'a × b = (a/2) × (2b). Trading a factor of 2 turns 35 into 70 or 1.5 into 3 without changing the product.',
    skillTags: ['mul_halve_double'],
    examples: [
      {
        strategyId: 'mul_halve_double',
        strategyTitle: 'Halving & Doubling',
        steps: [
          { expression: '16 × 35 → (16 ÷ 2) × (35 × 2)', note: 'Trade factor of 2', resultText: '8 × 70' },
          { expression: '8 × 70', note: 'Single-digit fact × 10', resultText: '560' },
        ],
        finalText: '560',
      },
      {
        strategyId: 'mul_halve_double',
        strategyTitle: 'Halving & Doubling',
        steps: [
          { expression: '14 × 45 → 7 × 90', note: 'Halve 14, double 45', resultText: '7 × 90' },
          { expression: '7 × 90', note: 'Clean product', resultText: '630' },
        ],
        finalText: '630',
      },
    ],
    generatePracticeProblem: (rng, idx) => {
      const a = pick([8, 12, 14, 16, 18, 22, 24, 26, 28, 32, 36], rng);
      const b = pick([15, 25, 35, 45, 55, 65, 75], rng);
      const [pA, pB] = maybeSwap(a, b, rng);
      const prod = a * b;
      return makeStratProblem('mul_halve_double', idx, {
        operation: 'mul',
        prompt: `${pA} × ${pB}`,
        expectedAnswer: prod,
        expectedText: String(prod),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['mul_halve_double'],
        tier: 2,
        workedSolution: {
          strategyId: 'mul_halve_double',
          strategyTitle: 'Halving & Doubling',
          steps: [
            { expression: `${a} × ${b} → ${a / 2} × ${b * 2}`, note: 'Halve even factor, double 5-ending', resultText: `${a / 2} × ${b * 2}` },
            { expression: `${a / 2} × ${b * 2}`, note: 'Multiply cleaner pair', resultText: fmtNumComma(prod) },
          ],
          finalText: fmtNumComma(prod),
        },
      });
    },
  },
  {
    id: 'mul_round_adjust',
    module: 'Multiplication Core',
    title: 'Rounding & Adjusting',
    tagline: 'Multiply near-10/100 anchor, subtract residual',
    whyItWorks: '(k·10 − δ) × b = (k·10 × b) − δb. Replacing 29 with 30 − 1 removes tough carries.',
    skillTags: ['mul_round_adjust'],
    examples: [
      {
        strategyId: 'mul_round_adjust',
        strategyTitle: 'Rounding & Adjusting',
        steps: [
          { expression: '29 × 6 = (30 × 6) − (1 × 6)', note: 'Anchor at 30', resultText: '180 − 6' },
          { expression: '180 − 6', note: 'Adjust back', resultText: '174' },
        ],
        finalText: '174',
      },
      {
        strategyId: 'mul_round_adjust',
        strategyTitle: 'Rounding & Adjusting',
        steps: [
          { expression: '98 × 7 = (100 × 7) − (2 × 7)', note: 'Anchor at 100', resultText: '700 − 14' },
          { expression: '700 − 14', note: 'Adjust back', resultText: '686' },
        ],
        finalText: '686',
      },
    ],
    generatePracticeProblem: (rng, idx) => {
      const anchor = pick([20, 30, 40, 50, 60, 70, 80, 90, 100], rng);
      const delta = pick([-2, -1, 1, 2], rng);
      const a = anchor + delta;
      const b = ri(4, 9, rng);
      const [pA, pB] = maybeSwap(a, b, rng);
      const sign = delta < 0 ? '−' : '+';
      const absD = Math.abs(delta);
      const prod = a * b;
      return makeStratProblem('mul_round_adjust', idx, {
        operation: 'mul',
        prompt: `${pA} × ${pB}`,
        expectedAnswer: prod,
        expectedText: String(prod),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['mul_round_adjust'],
        tier: 2,
        workedSolution: {
          strategyId: 'mul_round_adjust',
          strategyTitle: 'Rounding & Adjusting',
          steps: [
            { expression: `${anchor} × ${b}`, note: 'Multiply clean anchor', resultText: fmtNumComma(anchor * b) },
            { expression: `${fmtNumComma(anchor * b)} ${sign} ${absD * b}`, note: `Adjust by ${absD} × ${b}`, resultText: fmtNumComma(prod) },
          ],
          finalText: fmtNumComma(prod),
        },
      });
    },
  },
  {
    id: 'mul_friendly_5_25',
    module: 'Multiplication Core',
    title: 'Friendly Factors (×5, ×25, ×125)',
    tagline: 'Replace with ÷2, ÷4, ÷8 and shift decimal',
    whyItWorks: '5 = 10/2, 25 = 100/4, and 125 = 1000/8. Dividing by a power of 2 is drastically lighter than multiplying.',
    skillTags: ['mul_friendly_5_25'],
    examples: [
      {
        strategyId: 'mul_friendly_5_25',
        strategyTitle: 'Friendly Factors (×5, ×25, ×125)',
        steps: [
          { expression: '48 × 25 = (48 ÷ 4) × 100', note: 'Rewrite 25 as 100/4', resultText: '12 × 100' },
          { expression: '12 × 100', note: 'Append two zeros', resultText: '1200' },
        ],
        finalText: '1200',
      },
      {
        strategyId: 'mul_friendly_5_25',
        strategyTitle: 'Friendly Factors (×5, ×25, ×125)',
        steps: [
          { expression: '64 × 125 = (64 ÷ 8) × 1000', note: 'Rewrite 125 as 1000/8', resultText: '8 × 1000' },
          { expression: '8 × 1000', note: 'Append three zeros', resultText: '8000' },
        ],
        finalText: '8000',
      },
    ],
    generatePracticeProblem: (rng, idx) => {
      const f = pick([5, 25, 125], rng);
      const div = f === 5 ? 2 : f === 25 ? 4 : 8;
      const mult = f === 5 ? 10 : f === 25 ? 100 : 1000;
      const q = f === 5 ? ri(9, 48, rng) : f === 25 ? ri(4, 24, rng) : ri(3, 12, rng);
      const a = q * div;
      const [pA, pB] = maybeSwap(a, f, rng);
      const prod = a * f;
      return makeStratProblem('mul_friendly_5_25', idx, {
        operation: 'mul',
        prompt: `${pA} × ${pB}`,
        expectedAnswer: prod,
        expectedText: String(prod),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['mul_friendly_5_25'],
        tier: 2,
        workedSolution: {
          strategyId: 'mul_friendly_5_25',
          strategyTitle: 'Friendly Factors',
          steps: [
            { expression: `${a} ÷ ${div}`, note: `Because ${f} = ${fmtNumComma(mult)}/${div}`, resultText: fmtNumComma(q) },
            { expression: `${fmtNumComma(q)} × ${fmtNumComma(mult)}`, note: 'Shift decimal right', resultText: fmtNumComma(prod) },
          ],
          finalText: fmtNumComma(prod),
        },
      });
    },
  },
  {
    id: 'mul_near_10_11',
    module: 'Multiplication Core',
    title: 'Near-10 & 11 (×9, ×11, ×99)',
    tagline: '×10 ± n and ×100 − n identities',
    whyItWorks: 'Multiplying by 10 or 100 only shifts digits, so ×11 = 10n + n, ×9 = 10n − n, and ×99 = 100n − n.',
    skillTags: ['mul_near_10_11'],
    examples: [
      {
        strategyId: 'mul_near_10_11',
        strategyTitle: 'Near-10 & 11',
        steps: [
          { expression: '74 × 11 = 740 + 74', note: '10n + n', resultText: '814' },
        ],
        finalText: '814',
      },
      {
        strategyId: 'mul_near_10_11',
        strategyTitle: 'Near-10 & 11',
        steps: [
          { expression: '37 × 99 = 3700 − 37', note: '100n − n', resultText: '3663' },
        ],
        finalText: '3663',
      },
    ],
    generatePracticeProblem: (rng, idx) => {
      const k = pick([9, 11, 99], rng);
      const a = k === 99 ? ri(12, 49, rng) : ri(18, 96, rng);
      const [pA, pB] = maybeSwap(a, k, rng);
      const base = k === 99 ? 100 : 10;
      const sign = k === 11 ? '+' : '−';
      const prod = a * k;
      return makeStratProblem('mul_near_10_11', idx, {
        operation: 'mul',
        prompt: `${pA} × ${pB}`,
        expectedAnswer: prod,
        expectedText: String(prod),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['mul_near_10_11'],
        tier: 2,
        workedSolution: {
          strategyId: 'mul_near_10_11',
          strategyTitle: 'Near-10 & 11 Identity',
          steps: [
            { expression: `${fmtNumComma(a * base)} ${sign} ${a}`, note: `${k} = ${base} ${sign} 1`, resultText: fmtNumComma(prod) },
          ],
          finalText: fmtNumComma(prod),
        },
      });
    },
  },
  {
    id: 'mul_dist_2x2',
    module: 'Multi-Digit & Powers',
    title: 'Distributive 2×2 Multiplication',
    tagline: 'Split the simpler factor into tens + ones',
    whyItWorks: 'a × (10t + o) = a·10t + a·o keeps only two sub-products in memory rather than juggling four criss-cross digits.',
    skillTags: ['mul_dist_2x2'],
    examples: [buildL2rMulSteps(24, 37, 'mul_dist_2x2'), buildL2rMulSteps(43, 26, 'mul_dist_2x2')],
    generatePracticeProblem: (rng, idx) => {
      const [a, b] = drawBandedMulPair({
        aMin: 14,
        aMax: 89,
        bMin: 14,
        bMax: 89,
        minScore: 5.5,
        maxScore: 10.5,
        rng,
        banShortcuts: true,
      });
      const [pA, pB] = maybeSwap(a, b, rng);
      return makeStratProblem('mul_dist_2x2', idx, {
        operation: 'mul',
        prompt: `${pA} × ${pB}`,
        expectedAnswer: a * b,
        expectedText: String(a * b),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['mul_dist_2x2'],
        tier: 3,
        workedSolution: buildL2rMulSteps(pA, pB, 'mul_dist_2x2'),
      });
    },
  },
  {
    id: 'mul_l2r_3x2',
    module: 'Multi-Digit & Powers',
    title: '3×2 Left-to-Right Decomposition',
    tagline: 'Quant ceiling: anchor tens product, add ones',
    whyItWorks: 'Splitting the 2-digit factor reduces a 3×2 product into two manageable 3×1 steps summed left to right.',
    skillTags: ['mul_l2r_3x2'],
    examples: [buildL2rMulSteps(243, 32, 'mul_l2r_3x2'), buildL2rMulSteps(412, 24, 'mul_l2r_3x2')],
    generatePracticeProblem: (rng, idx) => {
      const [a, b] = drawBandedMulPair({
        aMin: 112,
        aMax: 689,
        bMin: 12,
        bMax: 89,
        minScore: 9.0,
        maxScore: 15.0,
        rng,
        banShortcuts: true,
      });
      const [pA, pB] = maybeSwap(a, b, rng);
      return makeStratProblem('mul_l2r_3x2', idx, {
        operation: 'mul',
        prompt: `${pA} × ${pB}`,
        expectedAnswer: a * b,
        expectedText: String(a * b),
        operands: [pA, pB],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['mul_l2r_3x2'],
        tier: 4,
        workedSolution: buildL2rMulSteps(pA, pB, 'mul_l2r_3x2'),
      });
    },
  },
  {
    id: 'sq_anchors',
    module: 'Multi-Digit & Powers',
    title: 'Squaring Near Anchors & Ending in 5',
    tagline: '(n−a)(n+a) + a² and n5² = n(n+1)‖25',
    whyItWorks: 'Since (n−a)(n+a) = n² − a², shifting distance a to the nearest multiple of 10 or 5 turns squaring into one clean product plus a tiny square.',
    skillTags: ['sq_ending_5', 'sq_11_30', 'sq_near_anchor'],
    examples: [
      {
        strategyId: 'sq_anchors',
        strategyTitle: 'Squaring Near Anchors',
        steps: [
          { expression: '24² = (24−4)(24+4) + 4²', note: 'Shift a = 4 to hit 20', resultText: '(20 × 28) + 16' },
          { expression: '560 + 16', note: 'Add a²', resultText: '576' },
        ],
        finalText: '576',
      },
      {
        strategyId: 'sq_anchors',
        strategyTitle: 'Squaring Ending in 5',
        steps: [
          { expression: '65² → 6 × 7 = 42', note: 'Multiply leading digits by next integer', resultText: '42‖25 = 4225' },
        ],
        finalText: '4225',
      },
    ],
    generatePracticeProblem: (rng, idx) => {
      // Strictly near 50 or 100 anchors (excluding 5-endings; ZERO silent re-tagging!)
      const pool = [
        41, 42, 43, 44, 46, 47, 48, 49,
        51, 52, 53, 54, 56, 57, 58, 59,
        91, 92, 93, 94, 96, 97, 98, 99,
        101, 102, 103, 104, 106, 107, 108, 109,
      ];
      const n = pick(pool, rng);
      const ans = n * n;
      const near100 = n >= 80;
      const base = near100 ? 100 : 50;
      const diff = n - base;
      const d = Math.abs(diff);
      const sign = diff >= 0 ? '+' : '−';
      const head = near100 ? (100 + 2 * diff) * 100 : (25 + diff) * 100;
      const sol: WorkedSolution = near100
        ? {
            strategyId: 'sq_anchors',
            strategyTitle: 'Square Near 100',
            steps: [
              { expression: `(100 ${sign} ${2 * d}) × 100`, note: `Shift by ${diff >= 0 ? '+' : '−'}${d} from 100`, resultText: fmtNumComma(head) },
              { expression: `${fmtNumComma(head)} + ${d * d}`, note: `Add ${d}²`, resultText: fmtNumComma(ans) },
            ],
            finalText: fmtNumComma(ans),
          }
        : {
            strategyId: 'sq_anchors',
            strategyTitle: 'Square Near 50',
            steps: [
              { expression: `(25 ${sign} ${d}) × 100`, note: `Anchor 50² = 2,500 (${diff >= 0 ? '+' : '−'}${d})`, resultText: fmtNumComma(head) },
              { expression: `${fmtNumComma(head)} + ${d * d}`, note: `Add ${d}²`, resultText: fmtNumComma(ans) },
            ],
            finalText: fmtNumComma(ans),
          };
      return makeStratProblem('sq_anchors', idx, {
        operation: 'square',
        prompt: `${n}²`,
        expectedAnswer: ans,
        expectedText: String(ans),
        operands: [n],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: ['sq_near_anchor'],
        tier: 3,
        workedSolution: sol,
      });
    },
  },
  {
    id: 'div_chunking',
    module: 'Multi-Digit & Powers',
    title: 'Chunking Division (up to 6÷2)',
    tagline: 'Peel clean 100×, 10×, 1× multiples left to right',
    whyItWorks: 'Division is repeated subtraction in bulk. Taking out large known multiples (or slightly overshooting and adjusting) mirrors how quants divide mentally.',
    skillTags: ['div_3x1_chunk', 'div_4x2_chunk', 'div_6x2_chunk'],
    examples: [buildChunkDivSteps(468, 6), buildChunkDivSteps(14352, 24)],
    generatePracticeProblem: (rng, idx) => {
      const hard = rng() < 0.4;
      const divisor = hard ? ri(12, 48, rng) : ri(4, 12, rng);
      const q = hard ? ri(104, 1200, rng) : ri(24, 180, rng);
      const dividend = divisor * q;
      return makeStratProblem('div_chunking', idx, {
        operation: 'div',
        prompt: `${dividend} ÷ ${divisor}`,
        expectedAnswer: q,
        expectedText: String(q),
        operands: [dividend, divisor],
        decimalPlaces: 0,
        allowNegative: false,
        skillTags: [dividend >= 10000 ? 'div_6x2_chunk' : hard ? 'div_4x2_chunk' : 'div_3x1_chunk'],
        tier: dividend >= 10000 ? 4 : hard ? 3 : 2,
        workedSolution: buildChunkDivSteps(dividend, divisor),
      });
    },
  },
  {
    id: 'pct_anchor_split',
    module: 'Applied Numeracy',
    title: 'Anchor Percentage Decomposition',
    tagline: 'Build any % from 10%, 5%, 1%, or 100% − x%',
    whyItWorks: 'Moving the decimal gives 10% and 1% instantaneously; halving gives 5% and 2.5%. Stacking them solves any realistic percentage.',
    skillTags: ['pct_anchor', 'pct_messy'],
    examples: [buildPctAnchorSteps(17, 240), buildPctAnchorSteps(95, 420)],
    generatePracticeProblem: (rng, idx) => {
      const pct = pick([12, 15, 17, 18, 22, 24, 35, 95, 98], rng);
      const base = pick([120, 160, 200, 240, 280, 320, 360, 400, 450, 500, 600], rng);
      const ans = rdp((pct * base) / 100, 2);
      return makeStratProblem('pct_anchor_split', idx, {
        operation: 'pct',
        prompt: `${pct}% of ${base}`,
        expectedAnswer: ans,
        expectedText: fmtNumComma(ans).replace(/,/g, ''),
        operands: [pct, base],
        decimalPlaces: 2,
        allowNegative: false,
        skillTags: ['pct_anchor'],
        tier: 2,
        workedSolution: buildPctAnchorSteps(pct, base),
      });
    },
  },
  {
    id: 'biz_margin_r72',
    module: 'Applied Numeracy',
    title: 'Margin, Stacked Discounts & Rule of 72',
    tagline: 'Divide profit by price; multiply discounts; 72 / r%',
    whyItWorks: 'Margin uses selling price as the denominator, discounts multiply rather than add, and 72 approximates 100·ln(2) ≈ 69.3 adjusted for discrete compounding.',
    skillTags: ['biz_tip_discount', 'biz_margin_markup', 'biz_rule_72'],
    examples: [
      {
        strategyId: 'biz_margin_r72',
        strategyTitle: 'Margin vs. Markup',
        steps: [
          { expression: 'Cost $60, Price $80 → Profit $20', note: 'Always divide by Price for Margin', resultText: '20 / 80 = 25% margin' },
          { expression: 'Markup = 20 / 60', note: 'Compare to Cost denominator', resultText: '33.3% markup' },
        ],
        finalText: '25% margin',
      },
      {
        strategyId: 'biz_margin_r72',
        strategyTitle: 'Stacked Discounts',
        steps: [
          { expression: '−20% then −10% → 0.80 × 0.90', note: 'Multiply retained fractions', resultText: '0.72 retained' },
          { expression: '1 − 0.72', note: 'True combined discount', resultText: '28% off (not 30%)' },
        ],
        finalText: '28% off',
      },
    ],
    generatePracticeProblem: (rng, idx) => {
      const kind = idx % 3;
      if (kind === 0) {
        const subRoll = rng();
        if (subRoll < 0.45) {
          // Stacked discounts (two-tier semantic prompt preserving "then")
          const price = pick([100, 120, 150, 200, 250, 400], rng);
          const d1 = pick([20, 25, 30, 40], rng);
          const d2 = pick([10, 20], rng);
          const after1 = rdp(price * (1 - d1 / 100), 2);
          const ans = rdp(after1 * (1 - d2 / 100), 2);
          return makeStratProblem('biz_margin_r72', idx, {
            operation: 'workplace',
            prompt: `$${price}\n${d1}% off, then ${d2}% off`,
            expectedAnswer: ans,
            expectedText: String(ans),
            operands: [price, d1, d2],
            decimalPlaces: 2,
            allowNegative: false,
            unitLabel: '$',
            skillTags: ['biz_tip_discount'],
            tier: 3,
            workedSolution: {
              strategyId: 'biz_margin_r72',
              strategyTitle: 'Stacked Discounts',
              steps: [
                { expression: `$${price} × ${(1 - d1 / 100).toFixed(2)}`, note: `After first −${d1}% discount`, resultText: `$${fmtNumComma(after1)}` },
                { expression: `$${fmtNumComma(after1)} × ${(1 - d2 / 100).toFixed(2)}`, note: `Then −${d2}% off remaining`, resultText: `$${fmtNumComma(ans)}` },
              ],
              finalText: `$${fmtNumComma(ans)}`,
            },
          });
        }
        if (subRoll < 0.80) {
          // Real restaurant tip
          const tip = pick([15, 18, 20], rng);
          const bill = pick([20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 150, 160, 180, 200], rng);
          const ans = rdp((bill * tip) / 100, 2);
          const tenPct = rdp(bill * 0.1, 2);
          return makeStratProblem('biz_margin_r72', idx, {
            operation: 'workplace',
            prompt: `${tip}% tip on $${bill}`,
            expectedAnswer: ans,
            expectedText: String(ans),
            operands: [tip, bill],
            decimalPlaces: 2,
            allowNegative: false,
            unitLabel: '$',
            skillTags: ['biz_tip_discount'],
            tier: 3,
            workedSolution: {
              strategyId: 'biz_margin_r72',
              strategyTitle: 'Restaurant Tip Shortcut',
              steps: [
                { expression: `10% of $${bill}`, note: 'Shift decimal one place', resultText: `$${fmtNumComma(tenPct)}` },
                { expression: tip === 20 ? `2 × $${fmtNumComma(tenPct)}` : tip === 15 ? `$${fmtNumComma(tenPct)} + $${fmtNumComma(tenPct / 2)}` : `2 × $${fmtNumComma(tenPct)} − 2%`, note: `Build ${tip}% from 10%`, resultText: `$${fmtNumComma(ans)}` },
              ],
              finalText: `$${fmtNumComma(ans)}`,
            },
          });
        }
        // Single discount final price
        const price = pick([40, 60, 80, 120, 150, 160, 200, 240, 250, 300], rng);
        const d = pick([15, 20, 25, 30, 35, 40], rng);
        const off = rdp((price * d) / 100, 2);
        const ans = rdp(price - off, 2);
        return makeStratProblem('biz_margin_r72', idx, {
          operation: 'workplace',
          prompt: `$${price} at ${d}% off`,
          expectedAnswer: ans,
          expectedText: String(ans),
          operands: [price, d],
          decimalPlaces: 2,
          allowNegative: false,
          unitLabel: '$',
          skillTags: ['biz_tip_discount'],
          tier: 3,
          workedSolution: {
            strategyId: 'biz_margin_r72',
            strategyTitle: 'Discount Final Price',
            steps: [
              { expression: `${d}% of $${price}`, note: 'Find amount off', resultText: `$${fmtNumComma(off)}` },
              { expression: `$${price} − $${fmtNumComma(off)}`, note: 'Subtract from sticker price', resultText: `$${fmtNumComma(ans)}` },
            ],
            finalText: `$${fmtNumComma(ans)}`,
          },
        });
      }
      if (kind === 1) {
        // Parametric exact-integer Margin / Markup / Price (zero silent rounding!)
        const subRoll = rng();
        if (subRoll < 0.50) {
          const marginPct = pick([10, 20, 25, 30, 40, 50, 60], rng);
          const price = pick([40, 60, 80, 100, 120, 140, 160, 180, 200, 240, 280, 300, 400], rng);
          const cost = Math.round((price * (100 - marginPct)) / 100);
          return makeStratProblem('biz_margin_r72', idx, {
            operation: 'workplace',
            prompt: `Cost $${cost}, Price $${price}\nMargin %?`,
            expectedAnswer: marginPct,
            expectedText: String(marginPct),
            operands: [cost, price],
            decimalPlaces: 0,
            allowNegative: false,
            unitLabel: '%',
            skillTags: ['biz_margin_markup'],
            tier: 3,
            workedSolution: {
              strategyId: 'biz_margin_r72',
              strategyTitle: 'Gross Margin %',
              steps: [
                { expression: `$${price} − $${cost}`, note: 'Gross profit', resultText: `$${price - cost}` },
                { expression: `${price - cost}/${price} × 100%`, note: 'Divide profit by selling price', resultText: `${marginPct}%` },
              ],
              finalText: `${marginPct}%`,
            },
          });
        }
        if (subRoll < 0.80) {
          const markupPct = pick([10, 20, 25, 30, 40, 50, 60, 75, 100], rng);
          const cost = pick([20, 40, 60, 80, 100, 120, 160, 200], rng);
          const price = Math.round((cost * (100 + markupPct)) / 100);
          return makeStratProblem('biz_margin_r72', idx, {
            operation: 'workplace',
            prompt: `Cost $${cost}, Price $${price}\nMarkup %?`,
            expectedAnswer: markupPct,
            expectedText: String(markupPct),
            operands: [cost, price],
            decimalPlaces: 0,
            allowNegative: false,
            unitLabel: '%',
            skillTags: ['biz_margin_markup'],
            tier: 3,
            workedSolution: {
              strategyId: 'biz_margin_r72',
              strategyTitle: 'Markup %',
              steps: [
                { expression: `$${price} − $${cost}`, note: 'Profit added', resultText: `$${price - cost}` },
                { expression: `${price - cost}/${cost} × 100%`, note: 'Divide profit by cost', resultText: `${markupPct}%` },
              ],
              finalText: `${markupPct}%`,
            },
          });
        }
        const markupPct = pick([10, 20, 25, 30, 40, 50, 60, 75, 100], rng);
        const cost = pick([20, 40, 60, 80, 100, 120, 160, 200], rng);
        const price = Math.round((cost * (100 + markupPct)) / 100);
        return makeStratProblem('biz_margin_r72', idx, {
          operation: 'workplace',
          prompt: `Cost $${cost}, +${markupPct}% markup\nSelling price?`,
          expectedAnswer: price,
          expectedText: String(price),
          operands: [cost, markupPct],
          decimalPlaces: 0,
          allowNegative: false,
          unitLabel: '$',
          skillTags: ['biz_margin_markup'],
          tier: 3,
          workedSolution: {
            strategyId: 'biz_margin_r72',
            strategyTitle: 'Selling Price from Markup',
            steps: [
              { expression: `${markupPct}% of $${cost}`, note: 'Markup dollars', resultText: `$${price - cost}` },
              { expression: `$${cost} + $${price - cost}`, note: 'Add to cost', resultText: `$${fmtNumComma(price)}` },
            ],
            finalText: `$${fmtNumComma(price)}`,
          },
        });
      }
      const r = pick([2, 3, 4, 6, 8, 9, 12, 18, 24], rng);
      const yrs = rdp(72 / r, 0);
      return makeStratProblem('biz_margin_r72', idx, {
        operation: 'workplace',
        prompt: `Double at ${r}%/yr = ? yrs`,
        expectedAnswer: yrs,
        expectedText: String(yrs),
        operands: [72, r],
        decimalPlaces: 0,
        allowNegative: false,
        unitLabel: 'yrs',
        skillTags: ['biz_rule_72'],
        tier: 2,
        workedSolution: {
          strategyId: 'biz_margin_r72',
          strategyTitle: 'Rule of 72',
          steps: [
            { expression: `72 ÷ ${r}`, note: 'Years to double', resultText: `${yrs} yrs` },
          ],
          finalText: `${yrs} yrs`,
        },
      });
    },
  },
];

export const STRATEGY_MAP: Record<StrategyId, StrategyCard> = STRATEGIES.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<StrategyId, StrategyCard>
);

/**
 * Scoped operand-aware explainer:
 *  - Returns pre-attached workedSolution immediately (guaranteed crisp in strategy drills).
 *  - Checks high-leverage exact identities for arbitrary problems.
 *  - Falls back cleanly to standard left-to-right decomposition / chunking division.
 */
export function explainProblem(problem: Problem): WorkedSolution {
  const attach = (sol: WorkedSolution): WorkedSolution => ({
    ...sol,
    prompt: sol.prompt ?? problem.prompt,
  });

  if (problem.workedSolution) {
    return attach(problem.workedSolution);
  }

  const [a, b] = problem.operands;

  if (problem.operation === 'mul' && Number.isInteger(a) && Number.isInteger(b) && a > 0 && b > 0) {
    // 1. Friendly factors ×5, ×25, ×125
    const checkFriendly = (x: number, y: number): WorkedSolution | null => {
      if (y === 5 && x % 2 === 0) {
        return {
          strategyId: 'mul_friendly_5_25',
          strategyTitle: 'Friendly Factor (×5 = ÷2 × 10)',
          steps: [
            { expression: `${x} ÷ 2`, note: 'Halve first', resultText: fmtNumComma(x / 2) },
            { expression: `${fmtNumComma(x / 2)} × 10`, note: 'Multiply by 10', resultText: fmtNumComma(x * 5) },
          ],
          finalText: fmtNumComma(x * 5),
        };
      }
      if (y === 25 && x % 4 === 0) {
        return {
          strategyId: 'mul_friendly_5_25',
          strategyTitle: 'Friendly Factor (×25 = ÷4 × 100)',
          steps: [
            { expression: `${x} ÷ 4`, note: 'Quarter first', resultText: fmtNumComma(x / 4) },
            { expression: `${fmtNumComma(x / 4)} × 100`, note: 'Multiply by 100', resultText: fmtNumComma(x * 25) },
          ],
          finalText: fmtNumComma(x * 25),
        };
      }
      if (y === 125 && x % 8 === 0) {
        return {
          strategyId: 'mul_friendly_5_25',
          strategyTitle: 'Friendly Factor (×125 = ÷8 × 1,000)',
          steps: [
            { expression: `${x} ÷ 8`, note: 'Divide by 8', resultText: fmtNumComma(x / 8) },
            { expression: `${fmtNumComma(x / 8)} × 1,000`, note: 'Multiply by 1,000', resultText: fmtNumComma(x * 125) },
          ],
          finalText: fmtNumComma(x * 125),
        };
      }
      return null;
    };
    const f1 = checkFriendly(a, b) ?? checkFriendly(b, a);
    if (f1) return attach(f1);

    // 2. Near-10/11 (×9, ×11, ×99)
    const checkNear = (x: number, y: number): WorkedSolution | null => {
      if (y === 11) {
        return {
          strategyId: 'mul_near_10_11',
          strategyTitle: '×11 Identity (10n + n)',
          steps: [{ expression: `${fmtNumComma(x * 10)} + ${x}`, note: '10× plus 1×', resultText: fmtNumComma(x * 11) }],
          finalText: fmtNumComma(x * 11),
        };
      }
      if (y === 9) {
        return {
          strategyId: 'mul_near_10_11',
          strategyTitle: '×9 Identity (10n − n)',
          steps: [{ expression: `${fmtNumComma(x * 10)} − ${x}`, note: '10× minus 1×', resultText: fmtNumComma(x * 9) }],
          finalText: fmtNumComma(x * 9),
        };
      }
      if (y === 99) {
        return {
          strategyId: 'mul_near_10_11',
          strategyTitle: '×99 Identity (100n − n)',
          steps: [{ expression: `${fmtNumComma(x * 100)} − ${x}`, note: '100× minus 1×', resultText: fmtNumComma(x * 99) }],
          finalText: fmtNumComma(x * 99),
        };
      }
      return null;
    };
    const n1 = checkNear(a, b) ?? checkNear(b, a);
    if (n1) return attach(n1);

    // 3. Halving & Doubling (even × ending-in-5)
    if (a % 2 === 0 && b % 10 === 5 && b >= 15) {
      return attach({
        strategyId: 'mul_halve_double',
        strategyTitle: 'Halving & Doubling',
        steps: [
          { expression: `${a / 2} × ${b * 2}`, note: 'Halve even, double 5-ending', resultText: fmtNumComma(a * b) },
        ],
        finalText: fmtNumComma(a * b),
      });
    }
    if (b % 2 === 0 && a % 10 === 5 && a >= 15) {
      return attach({
        strategyId: 'mul_halve_double',
        strategyTitle: 'Halving & Doubling',
        steps: [
          { expression: `${b / 2} × ${a * 2}`, note: 'Halve even, double 5-ending', resultText: fmtNumComma(a * b) },
        ],
        finalText: fmtNumComma(a * b),
      });
    }

    // 4. Clean left-to-right fallback
    const stratId: StrategyId = a >= 100 || b >= 100 ? 'mul_l2r_3x2' : a >= 10 && b >= 10 ? 'mul_dist_2x2' : 'mul_l2r_2x1';
    return attach(buildL2rMulSteps(a, b, stratId));
  }

  if (problem.operation === 'square' && Number.isInteger(a)) {
    const ans = a * a;
    if (a % 10 === 5) {
      const p = Math.floor(a / 10);
      return attach({
        strategyId: 'sq_anchors',
        strategyTitle: 'Squaring Ending in 5',
        steps: [{ expression: `${p} × ${p + 1} ‖ 25`, note: 'Prefix × (prefix+1), append 25', resultText: fmtNumComma(ans) }],
        finalText: fmtNumComma(ans),
      });
    }
    const d = Math.min(a % 10, 10 - (a % 10));
    return attach({
      strategyId: 'sq_anchors',
      strategyTitle: 'Squaring Near Anchor',
      steps: [
        { expression: `(${a - d} × ${a + d}) + ${d}²`, note: `Shift ${d} to hit nearest ten`, resultText: `${fmtNumComma((a - d) * (a + d))} + ${d * d}` },
        { expression: `${fmtNumComma((a - d) * (a + d))} + ${d * d}`, note: 'Combine', resultText: fmtNumComma(ans) },
      ],
      finalText: fmtNumComma(ans),
    });
  }

  if (problem.operation === 'div' && Number.isInteger(a) && Number.isInteger(b) && b > 0 && a % b === 0) {
    return attach(buildChunkDivSteps(a, b));
  }

  if (problem.operation === 'add' && Number.isInteger(a) && Number.isInteger(b) && a > 0 && b > 0) {
    const distA = Math.min(a % 10, 10 - (a % 10));
    const distB = Math.min(b % 10, 10 - (b % 10));
    if (a >= 10 && distA > 0 && distA <= 2 && a % 10 >= 8) {
      const delta = 10 - (a % 10);
      return attach({
        strategyId: 'add_round_comp',
        strategyTitle: 'Rounding & Compensation',
        steps: [
          { expression: `(${a} + ${delta}) + (${b} − ${delta})`, note: `Round ${a} up to ${a + delta}`, resultText: `${a + delta} + ${b - delta}` },
          { expression: `${a + delta} + ${b - delta}`, note: 'Clean sum', resultText: fmtNumComma(a + b) },
        ],
        finalText: fmtNumComma(a + b),
      });
    }
    if (b >= 10 && distB > 0 && distB <= 2 && b % 10 >= 8) {
      const delta = 10 - (b % 10);
      return attach({
        strategyId: 'add_round_comp',
        strategyTitle: 'Rounding & Compensation',
        steps: [
          { expression: `(${a} − ${delta}) + (${b} + ${delta})`, note: `Round ${b} up to ${b + delta}`, resultText: `${a - delta} + ${b + delta}` },
          { expression: `${a - delta} + ${b + delta}`, note: 'Clean sum', resultText: fmtNumComma(a + b) },
        ],
        finalText: fmtNumComma(a + b),
      });
    }
    return attach(buildL2rAddSteps(a, b));
  }

  if (problem.operation === 'sub' && Number.isInteger(a) && Number.isInteger(b) && b > 0) {
    if (b >= 10 && b % 10 >= 8) {
      const delta = 10 - (b % 10);
      return attach({
        strategyId: 'sub_complement',
        strategyTitle: 'Rounding Subtrahend',
        steps: [
          { expression: `${a} − ${b + delta}`, note: `Round ${b} up to ${b + delta}`, resultText: fmtNumComma(a - (b + delta)) },
          { expression: `${a - (b + delta)} + ${delta}`, note: `Add back ${delta}`, resultText: fmtNumComma(a - b) },
        ],
        finalText: fmtNumComma(a - b),
      });
    }
    return attach(buildL2rSubSteps(a, b));
  }

  if (problem.operation === 'pct' && a !== undefined && b !== undefined) {
    return attach(buildPctAnchorSteps(a, b));
  }

  return attach({
    strategyId: problem.recommendedStrategyId,
    strategyTitle: STRATEGY_MAP[problem.recommendedStrategyId]?.title ?? 'Direct Mental Check',
    steps: [
      {
        expression: problem.prompt,
        note: problem.referenceHint ?? 'Compute left-to-right carefully and verify magnitude.',
        resultText: fmtNumComma(problem.expectedAnswer),
      },
    ],
    finalText: fmtNumComma(problem.expectedAnswer),
  });
}
