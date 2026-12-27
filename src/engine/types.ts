export type Operation =
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'pct'
  | 'square'
  | 'sqrt'
  | 'power'
  | 'frac_dec'
  | 'workplace'
  | 'chain'
  | 'missing';

export type InputMode = 'auto_advance' | 'submit';

export type DifficultyTier = 1 | 2 | 3 | 4;

/**
 * 46 pure-numeric mental math skill tags across Tiers 1-4:
 * - 8 Tier 1, 20 Tier 2, 15 Tier 3, 3 Tier 4 (no repeating fractions)
 */
export type SkillFamily =
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'sq_pow'
  | 'pct_biz'
  | 'daily'
  | 'comp';

export type SkillTag =
  // Tier 1: Core facts & 2-digit basics + integer change
  | 'add_2d_nocarr' | 'add_2d_carry' | 'sub_2d_noborr' | 'sub_2d_borrow'
  | 'mul_fact_easy' | 'mul_fact_hard' | 'div_fact_inv'
  | 'daily_change_int'
  // Tier 2: Multi-digit L2R, friendly shortcuts, anchor %, daily life, comp anchors
  | 'add_3d_l2r' | 'add_round_comp' | 'sub_3d_l2r' | 'sub_complement'
  | 'mul_2x1_l2r' | 'mul_3x1_l2r' | 'mul_halve_double' | 'mul_round_adjust'
  | 'mul_friendly_5_25' | 'mul_near_10_11' | 'div_3x1_chunk'
  | 'sq_ending_5' | 'sq_11_30' | 'pct_anchor'
  | 'daily_change_dec' | 'daily_unit_split' | 'daily_time_math' | 'daily_scale_zeroes'
  | 'comp_missing_operand' | 'comp_frac_pct_anchor'
  // Tier 3: 2x2, decimals, negatives, terminating fractions, business, comp shortcuts
  | 'mul_dist_2x2' | 'div_4x2_chunk' | 'sq_near_anchor'
  | 'dec_add_sub' | 'dec_mul_div' | 'neg_signed'
  | 'frac_dec_terminating' | 'biz_tip_discount' | 'biz_margin_markup' | 'biz_rule_72'
  | 'daily_pct_change' | 'comp_powers_cubes' | 'comp_sqrt_perfect'
  | 'comp_chain_ops' | 'comp_diff_squares'
  // Tier 4: Quant / Competition ceiling
  | 'mul_l2r_3x2' | 'div_6x2_chunk' | 'pct_messy';

export type StrategyId =
  | 'add_l2r'
  | 'add_round_comp'
  | 'sub_complement'
  | 'mul_l2r_2x1'
  | 'mul_halve_double'
  | 'mul_round_adjust'
  | 'mul_friendly_5_25'
  | 'mul_near_10_11'
  | 'mul_dist_2x2'
  | 'mul_l2r_3x2'
  | 'sq_anchors'
  | 'div_chunking'
  | 'pct_anchor_split'
  | 'biz_margin_r72'
  | 'daily_practical'
  | 'comp_shortcut';

export type StrategyModule =
  | 'Add & Sub'
  | 'Multiplication Core'
  | 'Multi-Digit & Powers'
  | 'Applied Numeracy';

export interface WorkedStep {
  expression: string;
  note: string;
  resultText: string;
}

export interface WorkedSolution {
  strategyId: StrategyId;
  strategyTitle: string;
  steps: WorkedStep[];
  breakdownSteps?: WorkedStep[];
  prompt?: string;
  finalText: string;
}

export interface Problem {
  id: string;
  operation: Operation;
  prompt: string;
  expectedAnswer: number;
  expectedText: string;
  tolerance?: number;
  operands: number[];
  decimalPlaces: number;
  allowNegative: boolean;
  skillTags: SkillTag[];
  tier: DifficultyTier;
  recommendedStrategyId: StrategyId;
  referenceHint?: string;
  workedSolution?: WorkedSolution;
  unitLabel?: string;
  priorMs?: number;
}

export interface RecentResult {
  ok: boolean;
  ms: number;
  clean: boolean;
}

export interface SkillStat {
  skillTag: SkillTag;
  attemptsCount: number;
  recentResults: RecentResult[];
  recentCleanMs: number[];
  rollingAccuracy: number;
  rollingCleanRate: number;
  medianMs: number;
  medianCleanMs: number;
  lastPracticedAt: number;
  nextRetestAt: number; // Expanding cross-session spaced follow-up (24h -> 3d -> 7d)
  retestStage: number;  // 0=none, 1=24h, 2=3d, 3=7d
}

export type FactBand = 'unseen' | 'developing' | 'fluent' | 'automatic';

export interface FactCell {
  a: number;
  b: number;
  attemptsCount: number;
  recentMs: number[];
  recentOk: number[];
  medianMs: number;
  accuracy: number;
  lastPracticedAt: number;
}

export type FlowCardKind =
  | 'warmup'
  | 'normal'
  | 'softball'
  | 'retest'
  | 'golden'
  | 'blitz';

export interface NearMissInfo {
  label: string;
}

export type CollectibleTier = 1 | 2 | 3; // 1=Plain, 2=Silver, 3=Gold

export interface OwnedCollectible {
  cardId: string;
  highestTier: CollectibleTier;
  countPlain: number;
  countSilver: number;
  countGold: number;
  firstAcquiredAt: number;
  lastAcquiredAt: number;
}

export interface ActiveBoost {
  bonus: number;           // Additive multiplier bonus (e.g. 0.5, 1.2, 2.0), capped at 2.0
  remainingQuestions: number; // Pure question-count ONLY (zero wall-clock timers)
}

export interface EconomyState {
  sparks: number;
  mPersistBps: number;     // Integer basis points: 100 = 1.00x; Plain +5, Silver +12, Gold +25
  dupePityCount: number;   // 0..4; 5th dupe auto-upgrades lowest-tier < Gold card by +1 tier
  activeBoost: ActiveBoost | null;
}

export interface CapsuleRollResult {
  cardId: string;
  rolledTier: CollectibleTier;
  isNew: boolean;
  isTierUpgrade: boolean;
  isDuplicate: boolean;
  boostGranted: ActiveBoost | null;
  pityUpgrade: {
    cardId: string;
    fromTier: CollectibleTier;
    toTier: CollectibleTier;
  } | null;
  nextOwned: OwnedCollectible;
  nextDupePityCount: number;
  nextActiveBoost: ActiveBoost | null;
  nextMPersistBps: number;
}

export interface AttemptRecord {
  timestamp: number;
  operation: Operation;
  prompt: string;
  expectedAnswer: number;
  expectedText: string;
  userAnswer: string;
  isCorrect: boolean;
  responseMs: number;
  rawResponseMs: number;
  targetMs: number;
  firstTryClean: boolean;
  inputMode: InputMode | 'show_how';
  flowKind: FlowCardKind;
  skillTags: SkillTag[];
  strategyId?: StrategyId | null;
  sparksEarned: number;
}
