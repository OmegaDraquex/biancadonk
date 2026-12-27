import type { DifficultyTier, FactBand, FactCell, Problem, SkillFamily, SkillStat, SkillTag } from './types';

export const SKILL_TIERS: Record<SkillTag, DifficultyTier> = {
  // Tier 1: Core facts, 2-digit basics & integer change (8 tags)
  add_2d_nocarr: 1,
  add_2d_carry: 1,
  sub_2d_noborr: 1,
  sub_2d_borrow: 1,
  mul_fact_easy: 1,
  mul_fact_hard: 1,
  div_fact_inv: 1,
  daily_change_int: 1,
  // Tier 2: L2R 3-digit add/sub, shortcuts, anchor %, daily life, signed, Rule of 72 (20 tags)
  add_3d_l2r: 2,
  add_round_comp: 2,
  sub_3d_l2r: 2,
  sub_complement: 2,
  mul_2x1_l2r: 2,
  mul_halve_double: 2,
  mul_round_adjust: 2,
  mul_friendly_5_25: 2,
  mul_near_10_11: 2,
  sq_ending_5: 2,
  sq_11_30: 2,
  pct_anchor: 2,
  daily_change_dec: 2,
  daily_unit_split: 2,
  daily_time_math: 2,
  daily_scale_zeroes: 2,
  comp_missing_operand: 2,
  comp_frac_pct_anchor: 2,
  neg_signed: 2,
  biz_rule_72: 2,
  // Tier 3: 3x1/3÷1, 2x2, 4÷2, decimals, terminating fractions, business, comp shortcuts (15 tags)
  mul_3x1_l2r: 3,
  div_3x1_chunk: 3,
  mul_dist_2x2: 3,
  div_4x2_chunk: 3,
  sq_near_anchor: 3,
  dec_add_sub: 3,
  dec_mul_div: 3,
  frac_dec_terminating: 3,
  biz_tip_discount: 3,
  biz_margin_markup: 3,
  daily_pct_change: 3,
  comp_powers_cubes: 3,
  comp_sqrt_perfect: 3,
  comp_chain_ops: 3,
  comp_diff_squares: 3,
  // Tier 4: Quant / Competition ceiling (3 tags)
  mul_l2r_3x2: 4,
  div_6x2_chunk: 4,
  pct_messy: 4,
};

export const SKILL_FAMILY: Record<SkillTag, SkillFamily> = {
  // add
  add_2d_nocarr: 'add',
  add_2d_carry: 'add',
  add_3d_l2r: 'add',
  add_round_comp: 'add',
  // sub
  sub_2d_noborr: 'sub',
  sub_2d_borrow: 'sub',
  sub_3d_l2r: 'sub',
  sub_complement: 'sub',
  neg_signed: 'sub',
  // mul
  mul_fact_easy: 'mul',
  mul_fact_hard: 'mul',
  mul_2x1_l2r: 'mul',
  mul_3x1_l2r: 'mul',
  mul_halve_double: 'mul',
  mul_round_adjust: 'mul',
  mul_friendly_5_25: 'mul',
  mul_near_10_11: 'mul',
  mul_dist_2x2: 'mul',
  mul_l2r_3x2: 'mul',
  // div
  div_fact_inv: 'div',
  div_3x1_chunk: 'div',
  div_4x2_chunk: 'div',
  div_6x2_chunk: 'div',
  // sq_pow
  sq_ending_5: 'sq_pow',
  sq_11_30: 'sq_pow',
  sq_near_anchor: 'sq_pow',
  comp_powers_cubes: 'sq_pow',
  comp_sqrt_perfect: 'sq_pow',
  comp_diff_squares: 'sq_pow',
  // pct_biz
  pct_anchor: 'pct_biz',
  pct_messy: 'pct_biz',
  biz_tip_discount: 'pct_biz',
  biz_margin_markup: 'pct_biz',
  biz_rule_72: 'pct_biz',
  daily_pct_change: 'pct_biz',
  // daily
  daily_change_int: 'daily',
  daily_change_dec: 'daily',
  daily_unit_split: 'daily',
  daily_time_math: 'daily',
  daily_scale_zeroes: 'daily',
  // comp
  comp_missing_operand: 'comp',
  comp_frac_pct_anchor: 'comp',
  comp_chain_ops: 'comp',
  dec_add_sub: 'comp',
  dec_mul_div: 'comp',
  frac_dec_terminating: 'comp',
};

export const SMALL_POOL_ANCHOR_TAGS = new Set<SkillTag>([
  'sq_ending_5',
  'biz_rule_72',
  'comp_powers_cubes',
  'comp_frac_pct_anchor',
  'comp_sqrt_perfect',
]);

export const ALL_SKILL_TAGS = Object.keys(SKILL_TIERS) as SkillTag[];
export const ENDLESS_SKILL_TAGS: SkillTag[] = [...ALL_SKILL_TAGS];

export const SKILL_LABELS: Record<SkillTag, string> = {
  add_2d_nocarr: '2-Digit Add',
  add_2d_carry: '2-Digit Carry',
  sub_2d_noborr: '2-Digit Sub',
  sub_2d_borrow: '2-Digit Borrow',
  mul_fact_easy: 'Core Facts',
  mul_fact_hard: 'Hard Facts',
  div_fact_inv: 'Fact Division',
  daily_change_int: 'Making Change',
  add_3d_l2r: '3-Digit Add',
  add_round_comp: 'Round & Adjust',
  sub_3d_l2r: '3-Digit Sub',
  sub_complement: 'Counting Up',
  mul_2x1_l2r: '2×1 Mult',
  mul_3x1_l2r: '3×1 Mult',
  mul_halve_double: 'Halve & Double',
  mul_round_adjust: 'Round Mult',
  mul_friendly_5_25: '×5 / ×25 Trick',
  mul_near_10_11: '×9 / ×11 / ×99',
  div_3x1_chunk: '3÷1 Chunking',
  sq_ending_5: 'Squares Ending 5',
  sq_11_30: 'Squares 11–30',
  pct_anchor: 'Anchor %',
  daily_change_dec: 'Bill Change ($)',
  daily_unit_split: 'Split & Unit Price',
  daily_time_math: 'Time Math',
  daily_scale_zeroes: 'Scale & Zeroes',
  comp_missing_operand: 'Missing Operand',
  comp_frac_pct_anchor: 'Fraction → %',
  mul_dist_2x2: '2×2 Mult',
  div_4x2_chunk: '4÷2 Chunking',
  sq_near_anchor: 'Squares Near 50/100',
  dec_add_sub: 'Decimal +/−',
  dec_mul_div: 'Decimal ×/÷',
  neg_signed: 'Negatives',
  frac_dec_terminating: 'Frac & Decimal',
  biz_tip_discount: 'Tips & Discounts',
  biz_margin_markup: 'Margin / Markup',
  biz_rule_72: 'Rule of 72',
  daily_pct_change: '% Change',
  comp_powers_cubes: 'Powers & Cubes',
  comp_sqrt_perfect: 'Square Roots',
  comp_chain_ops: '2-Step Chain',
  comp_diff_squares: 'Diff of Squares',
  mul_l2r_3x2: '3×2 Mult',
  div_6x2_chunk: '6÷2 Chunking',
  pct_messy: 'Messy %',
};

const OP_BASE_MS: Partial<Record<SkillTag, number>> = {
  add_2d_nocarr: 1200,
  add_2d_carry: 1900,
  sub_2d_noborr: 1400,
  sub_2d_borrow: 2200,
  mul_fact_easy: 900,
  mul_fact_hard: 1300,
  div_fact_inv: 1300,
  daily_change_int: 1600,
  add_3d_l2r: 2800,
  add_round_comp: 2400,
  sub_3d_l2r: 3200,
  sub_complement: 2300,
  mul_2x1_l2r: 2800,
  mul_3x1_l2r: 4400,
  mul_halve_double: 3000,
  mul_round_adjust: 3200,
  mul_friendly_5_25: 2500,
  mul_near_10_11: 2400,
  div_3x1_chunk: 3800,
  sq_ending_5: 2300,
  sq_11_30: 2500,
  pct_anchor: 2800,
  daily_change_dec: 3200,
  daily_unit_split: 3100,
  daily_time_math: 2600,
  daily_scale_zeroes: 2600,
  comp_missing_operand: 2600,
  comp_frac_pct_anchor: 2200,
  mul_dist_2x2: 5800,
  div_4x2_chunk: 6400,
  sq_near_anchor: 4800,
  dec_add_sub: 4200,
  dec_mul_div: 5400,
  neg_signed: 2800,
  frac_dec_terminating: 4400,
  biz_tip_discount: 4500,
  biz_margin_markup: 4600,
  biz_rule_72: 2600,
  daily_pct_change: 4000,
  comp_powers_cubes: 3000,
  comp_sqrt_perfect: 2800,
  comp_chain_ops: 4200,
  comp_diff_squares: 4000,
  mul_l2r_3x2: 9800,
  div_6x2_chunk: 12000,
  pct_messy: 8500,
};

export function skillBasePriorMs(tag: SkillTag): number {
  const mapped = OP_BASE_MS[tag];
  if (mapped !== undefined) return mapped;
  switch (SKILL_TIERS[tag]) {
    case 1: return 1500;
    case 2: return 2900;
    case 3: return 4600;
    case 4: return 9500;
  }
}

export function skillTargetLatencyMs(tag: SkillTag): number {
  return skillBasePriorMs(tag) + 600;
}

/**
 * Complexity-aware prior for a specific generated problem.
 */
export function computeProblemPriorMs(
  problem: Pick<Problem, 'skillTags' | 'expectedText' | 'decimalPlaces' | 'allowNegative'>,
  forceSubmit: boolean = false
): number {
  const tag = problem.skillTags[0] ?? 'add_2d_carry';
  const base = skillBasePriorMs(tag);
  const digits = problem.expectedText.replace(/−/g, '-').trim().length;
  const needsSubmit = forceSubmit || problem.decimalPlaces > 0 || problem.allowNegative;
  return base + 220 * digits + (needsSubmit ? 450 : 0);
}

/**
 * Audit patch: tightened AFK cap so bursty phone-down pauses cannot poison trimmed medians.
 */
export function computeAfkCapMs(priorMs: number): number {
  return Math.max(8000, Math.round(priorMs * 2.5));
}

/**
 * Audit patch: dynamic target time blended ONLY on clean solves, clamped to [0.75x, 1.35x] priorMs.
 * Prevents both sandbagging exploits and harsh expert compression.
 */
export function computeDynamicTargetMs(
  priorMs: number,
  stat: SkillStat | undefined
): number {
  const cleanCount = stat?.recentCleanMs?.length ?? 0;
  if (!stat || cleanCount < 3 || stat.medianCleanMs <= 0) {
    return priorMs;
  }
  const w = Math.min(0.65, (cleanCount - 2) / 12);
  const blended = (1 - w) * priorMs + w * stat.medianCleanMs;
  return Math.round(Math.max(priorMs * 0.75, Math.min(priorMs * 1.35, blended)));
}

export type PaceBand = 'fast' | 'normal' | 'slow';

export function classifyPaceBand(responseMs: number, targetMs: number, firstTryClean: boolean): PaceBand {
  if (firstTryClean && responseMs <= targetMs * 0.92) return 'fast';
  if (responseMs > targetMs * 1.65) return 'slow';
  return 'normal';
}

// Audit patch: relaxed tier unlock gate (80% of tags in Tier T)
export const TIER_UNLOCK_MIN_ATTEMPTS = 5;
export const TIER_UNLOCK_PASS_RATIO = 0.80;

export function isTagMasteredForTier(tag: SkillTag, stat: SkillStat | undefined): boolean {
  if (!stat || stat.attemptsCount < TIER_UNLOCK_MIN_ATTEMPTS) return false;
  const priorMs = skillBasePriorMs(tag) + 600;
  const cleanMed = stat.medianCleanMs > 0 ? stat.medianCleanMs : stat.medianMs;
  return (
    (stat.rollingAccuracy >= 0.85 && cleanMed <= 2.2 * priorMs) ||
    (stat.rollingAccuracy >= 0.90 && cleanMed <= 2.5 * priorMs)
  );
}

export function isTierMastered(
  tier: DifficultyTier,
  statsMap: Map<SkillTag, SkillStat>,
  allowedTags: SkillTag[] = ENDLESS_SKILL_TAGS
): boolean {
  const tags = allowedTags.filter((t) => SKILL_TIERS[t] === tier);
  if (tags.length === 0) return true;
  const masteredCount = tags.filter((t) => isTagMasteredForTier(t, statsMap.get(t))).length;
  return masteredCount >= Math.ceil(tags.length * TIER_UNLOCK_PASS_RATIO);
}

export function getUnlockedMaxTier(
  statsMap: Map<SkillTag, SkillStat>,
  allowedTags: SkillTag[] = ENDLESS_SKILL_TAGS
): DifficultyTier {
  if (!isTierMastered(1, statsMap, allowedTags)) return 1;
  if (!isTierMastered(2, statsMap, allowedTags)) return 2;
  if (!isTierMastered(3, statsMap, allowedTags)) return 3;
  return 4;
}

/**
 * Expanding cross-session retest schedule: 24h -> 3d -> 7d.
 */
export function computeNextRetestAt(stage: number, nowMs: number): number {
  const DAY = 86_400_000;
  if (stage <= 1) return nowMs + DAY;
  if (stage === 2) return nowMs + 3 * DAY;
  return nowMs + 7 * DAY;
}

/**
 * Priority weight strictly for already-seen tags (attemptsCount > 0).
 */
export function computeTagPriority(stat: SkillStat, nowMs: number): number {
  const stalenessDays = Math.min(14, Math.max(0, (nowMs - stat.lastPracticedAt) / 86_400_000));
  const targetMs = skillTargetLatencyMs(stat.skillTag);
  const rawSlow = stat.medianMs / targetMs - 0.8;
  const normalizedSlowness = Math.min(2.5, Math.max(0, rawSlow)) / 2.5;

  return (
    0.15 +
    0.50 * (1 - stat.rollingAccuracy) +
    0.25 * normalizedSlowness +
    0.10 * (stalenessDays / 14)
  );
}

export type AdaptiveBucket = 'weak_seen' | 'frontier_unseen' | 'confidence_mastered';

export interface AdaptiveSelection {
  tag: SkillTag;
  bucket: AdaptiveBucket;
  tier: DifficultyTier;
}

function pickWeighted<T>(items: Array<{ item: T; weight: number }>, rng: () => number): T {
  const total = items.reduce((s, x) => s + Math.max(0.001, x.weight), 0);
  let r = rng() * total;
  for (const entry of items) {
    r -= Math.max(0.001, entry.weight);
    if (r <= 0) return entry.item;
  }
  return items[items.length - 1].item;
}

function isPrerequisiteMet(tag: SkillTag, statsMap: Map<SkillTag, SkillStat>): boolean {
  // Require real familiarity on sq_11_30 or sq_ending_5 before serving comp_sqrt_perfect
  if (tag === 'comp_sqrt_perfect') {
    const s1 = statsMap.get('sq_11_30');
    const s2 = statsMap.get('sq_ending_5');
    const ok1 = !!s1 && s1.attemptsCount >= 5 && s1.rollingAccuracy >= 0.85;
    const ok2 = !!s2 && s2.attemptsCount >= 5 && s2.rollingAccuracy >= 0.85;
    return ok1 || ok2;
  }
  return true;
}

function isThrottledSmallPool(stat: SkillStat, nowMs: number): boolean {
  if (!SMALL_POOL_ANCHOR_TAGS.has(stat.skillTag)) return false;
  if (stat.attemptsCount < 5 || stat.rollingAccuracy < 0.90) return false;
  if (stat.nextRetestAt > 0 && stat.nextRetestAt <= nowMs) return false;
  return nowMs - stat.lastPracticedAt < 86_400_000;
}

/**
 * Mastery-gated adaptive tag selection:
 *  - When unseen unlocked tags exist: 50% weak/stale seen, 40% unseen frontier, 10% mastered
 *  - Otherwise: 85% weak/stale seen, 15% mastered maintenance
 *  - Small-pool anchor tags mastered & practiced within 24h get 0.25x weight
 */
export function selectAdaptiveTag(
  statsMap: Map<SkillTag, SkillStat>,
  rng: () => number,
  nowMs: number = Date.now(),
  allowedTags: SkillTag[] = ENDLESS_SKILL_TAGS
): AdaptiveSelection {
  const unlockedMaxTier = getUnlockedMaxTier(statsMap, allowedTags);

  const seen = allowedTags
    .map((t) => statsMap.get(t))
    .filter((s): s is SkillStat => s !== undefined && s.attemptsCount > 0);

  const unseenEligible = allowedTags.filter(
    (t) =>
      (statsMap.get(t)?.attemptsCount ?? 0) === 0 &&
      SKILL_TIERS[t] <= unlockedMaxTier &&
      isPrerequisiteMet(t, statsMap)
  );
  const mastered = seen.filter((s) => s.rollingAccuracy >= 0.90);

  const pickFrontierTag = (): SkillTag | null => {
    if (unseenEligible.length === 0) return null;
    for (const tier of [1, 2, 3, 4] as DifficultyTier[]) {
      if (tier > unlockedMaxTier) break;
      const cands = unseenEligible.filter((t) => SKILL_TIERS[t] === tier);
      if (cands.length > 0) {
        return cands[Math.floor(rng() * cands.length)];
      }
    }
    return null;
  };

  if (seen.length === 0) {
    const frontier = pickFrontierTag() ?? allowedTags[0];
    return { tag: frontier, bucket: 'frontier_unseen', tier: SKILL_TIERS[frontier] };
  }

  const roll = rng();

  if (unseenEligible.length > 0) {
    if (roll >= 0.90 && mastered.length > 0) {
      const weightedMastered = mastered.map((s) => ({
        item: s.skillTag,
        weight: isThrottledSmallPool(s, nowMs) ? 0.25 : 1.0,
      }));
      const chosen = pickWeighted(weightedMastered, rng);
      return { tag: chosen, bucket: 'confidence_mastered', tier: SKILL_TIERS[chosen] };
    }
    if (roll >= 0.50 && roll < 0.90) {
      const frontier = pickFrontierTag();
      if (frontier) {
        return { tag: frontier, bucket: 'frontier_unseen', tier: SKILL_TIERS[frontier] };
      }
    }
  } else if (roll >= 0.85 && mastered.length > 0) {
    const weightedMastered = mastered.map((s) => ({
      item: s.skillTag,
      weight: isThrottledSmallPool(s, nowMs) ? 0.25 : 1.0,
    }));
    const chosen = pickWeighted(weightedMastered, rng);
    return { tag: chosen, bucket: 'confidence_mastered', tier: SKILL_TIERS[chosen] };
  }

  const weighted = seen.map((s) => ({
    item: s.skillTag,
    weight: computeTagPriority(s, nowMs) * (isThrottledSmallPool(s, nowMs) ? 0.25 : 1.0),
  }));
  const tag = pickWeighted(weighted, rng);
  return { tag, bucket: 'weak_seen', tier: SKILL_TIERS[tag] };
}

export function normalizeFactPair(x: number, y: number): [number, number] | null {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
  if (x < 2 || x > 12 || y < 2 || y > 12) return null;
  return x <= y ? [x, y] : [y, x];
}

export function classifyFactBand(cell: FactCell | undefined): FactBand {
  if (!cell || cell.attemptsCount === 0) return 'unseen';
  if (cell.accuracy < 0.90 || cell.medianMs > 3500) return 'developing';
  if (cell.medianMs > 1500) return 'fluent';
  return 'automatic';
}

export function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function toLocalDateKey(ts: number = Date.now()): string {
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
