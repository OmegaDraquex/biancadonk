import {
  ENDLESS_SKILL_TAGS,
  SKILL_FAMILY,
  SKILL_TIERS,
  getUnlockedMaxTier,
  selectAdaptiveTag,
} from './adaptive';
import type { FlowCardKind, SkillFamily, SkillStat, SkillTag } from './types';

export const RUN_MULTIPLIER_LADDER = [1.0, 1.25, 1.5, 2.0, 2.5, 3.0, 4.0] as const;

// PRD Golden Card parameters (exact Markov renewal: ~6.69 eligible Qs, ~10.69 total w/ cooldown)
export const GOLDEN_PRD_STEP = 0.032;
export const GOLDEN_COOLDOWN_QS = 4;

// Dual-regime BLITZ parameters
export const FIRST_BLITZ_LENGTH = 5;
export const LATER_BLITZ_LENGTH = 4;
export const FIRST_BLITZ_CHARGE = { normal: 12, fast: 18, golden: 30 } as const;
export const LATER_BLITZ_CHARGE = { normal: 6, fast: 9, golden: 15 } as const;

export interface RetestEntry {
  tag: SkillTag;
  readyAtQ: number;
}

export interface PersistedFlowFields {
  surgePct: number;   // 0..100
  goldenPrdN: number; // monotonic count of eligible turns since last Golden Card
  mRunIdx: number;    // index into RUN_MULTIPLIER_LADDER
}

export interface FlowState extends PersistedFlowFields {
  questionIndex: number;
  warmupRemaining: number;
  softballRemaining: number;
  consecutiveMisses: number;
  goldenCooldown: number;
  blitzCountThisSession: number;
  blitzRemaining: number;
  blitzCleanFastCount: number;
  blitzLengthCurrent: number;
  lastTag: SkillTag | null;
  recentTags: SkillTag[];        // rolling ring buffer (max 15)
  recentFamilies: SkillFamily[]; // rolling ring buffer (max 6)
  retestQueue: RetestEntry[];
  audioStep: number; // gentle cycling in 12-tone Shepard loop
  audioOctaveAlt: boolean;
}

export function createInitialFlowState(persisted?: Partial<PersistedFlowFields>): FlowState {
  const mRunIdx = Math.max(
    0,
    Math.min(RUN_MULTIPLIER_LADDER.length - 1, Math.round(persisted?.mRunIdx ?? 0))
  );
  // Gently cool live run multiplier by 1 rung on cold launch so streak doesn't feel stale
  const cooledIdx = Math.max(0, mRunIdx > 0 ? mRunIdx - 1 : 0);
  return {
    surgePct: Math.max(0, Math.min(99, persisted?.surgePct ?? 0)),
    goldenPrdN: Math.max(0, Math.floor(persisted?.goldenPrdN ?? 0)),
    mRunIdx: cooledIdx,
    questionIndex: 0,
    warmupRemaining: 2,
    softballRemaining: 0,
    consecutiveMisses: 0,
    goldenCooldown: 2,
    blitzCountThisSession: 0,
    blitzRemaining: 0,
    blitzCleanFastCount: 0,
    blitzLengthCurrent: FIRST_BLITZ_LENGTH,
    lastTag: null,
    recentTags: [],
    recentFamilies: [],
    retestQueue: [],
    audioStep: 0,
    audioOctaveAlt: false,
  };
}

export function getRunMultiplier(state: FlowState): number {
  return RUN_MULTIPLIER_LADDER[state.mRunIdx] ?? 1.0;
}

export function computeMissRunIdx(currentIdx: number): number {
  // Audit patch: max(idx - 2, floor(idx / 2)) protects BOTH low and high rungs
  return Math.max(0, Math.max(currentIdx - 2, Math.floor(currentIdx / 2)));
}

export function goldenTriggerProbability(goldenPrdN: number): number {
  return Math.min(1, GOLDEN_PRD_STEP * Math.max(1, goldenPrdN));
}

export interface NextFlowPick {
  tag: SkillTag;
  kind: FlowCardKind;
  cardMult: number; // 1 = normal, 2 = BLITZ, 3 = Golden Card
  state: FlowState;
}

function pushHistory(state: FlowState, tag: SkillTag): void {
  state.lastTag = tag;
  state.recentTags = [...state.recentTags, tag].slice(-15);
  state.recentFamilies = [...state.recentFamilies, SKILL_FAMILY[tag]].slice(-6);
}

function getBlockedFamily(recentFamilies: readonly SkillFamily[]): SkillFamily | null {
  if (recentFamilies.length < 2) return null;
  const a = recentFamilies[recentFamilies.length - 1];
  const b = recentFamilies[recentFamilies.length - 2];
  return a === b ? a : null;
}

/**
 * Rolling diversity filter with graceful fallback:
 *  1. 3-Q tag cooldown (no repeat within last 3 questions)
 *  2. Max 3 appearances per tag in last 15 questions
 *  3. Max 2 consecutive questions from the same SkillFamily
 */
export function filterByDiversity(
  pool: readonly SkillTag[],
  recentTags: readonly SkillTag[],
  recentFamilies: readonly SkillFamily[]
): SkillTag[] {
  if (pool.length <= 1) return [...pool];
  const cooldownSet = new Set(recentTags.slice(-3));
  const counts = new Map<SkillTag, number>();
  for (const t of recentTags) counts.set(t, (counts.get(t) ?? 0) + 1);
  const blockedFamily = getBlockedFamily(recentFamilies);

  const strict = pool.filter(
    (t) =>
      !cooldownSet.has(t) &&
      (counts.get(t) ?? 0) < 3 &&
      (blockedFamily === null || SKILL_FAMILY[t] !== blockedFamily)
  );
  if (strict.length > 0) return strict;

  const noFamily = pool.filter((t) => !cooldownSet.has(t) && (counts.get(t) ?? 0) < 3);
  if (noFamily.length > 0) return noFamily;

  const cooldownOnly = pool.filter((t) => !cooldownSet.has(t));
  if (cooldownOnly.length > 0) return cooldownOnly;

  const last = recentTags[recentTags.length - 1];
  const notLast = pool.filter((t) => t !== last);
  return notLast.length > 0 ? notLast : [...pool];
}

function pickComfortTag(
  statsMap: Map<SkillTag, SkillStat>,
  state: FlowState,
  rng: () => number
): SkillTag {
  const masteredComfort = ENDLESS_SKILL_TAGS.filter((t) => {
    if (SKILL_TIERS[t] > 3) return false;
    const s = statsMap.get(t);
    return !!s && s.attemptsCount >= 5 && s.rollingAccuracy >= 0.85;
  });

  let basePool: SkillTag[];
  if (masteredComfort.length >= 8) {
    basePool = masteredComfort;
  } else {
    const tier1 = ENDLESS_SKILL_TAGS.filter((t) => SKILL_TIERS[t] === 1);
    const tier1Mastered = tier1.filter((t) => (statsMap.get(t)?.rollingAccuracy ?? 0) >= 0.85);
    basePool = tier1Mastered.length >= 4 ? tier1Mastered : tier1;
  }

  const filtered = filterByDiversity(basePool, state.recentTags, state.recentFamilies);
  return filtered[Math.floor(rng() * filtered.length)];
}

/**
 * Selects the next question tag + FlowCardKind enforcing:
 *  - 2-question mastery-scaled warmup
 *  - Active BLITZ burst (5 Qs first time, 4 Qs subsequent w/ 50% weak/frontier)
 *  - Softball recovery (1 on miss, 2 on consecutive double-miss; 0 on slow grind)
 *  - Expanding cross-session retest due (24h -> 3d -> 7d)
 *  - PRD Golden Card (~6.69 eligible Qs, 4-Q cooldown, 65% missed-sibling Redemption)
 *  - Rolling diversity filter (3-Q tag cooldown, max 3/15, max 2 consecutive family)
 */
export function selectNextFlowPick(
  prev: FlowState,
  statsMap: Map<SkillTag, SkillStat>,
  rng: () => number,
  nowMs: number = Date.now()
): NextFlowPick {
  const next: FlowState = {
    ...prev,
    recentTags: [...prev.recentTags],
    recentFamilies: [...prev.recentFamilies],
    retestQueue: [...prev.retestQueue],
  };

  const recentCooldown = new Set(next.recentTags.slice(-3));

  // 1. Cold-launch warmup (2 fast comfort wins, scales with mastery)
  if (next.warmupRemaining > 0) {
    next.warmupRemaining -= 1;
    const tag = pickComfortTag(statsMap, next, rng);
    pushHistory(next, tag);
    return { tag, kind: 'warmup', cardMult: 1, state: next };
  }

  // 2. Active BLITZ Overdrive
  if (next.blitzRemaining > 0) {
    next.blitzRemaining -= 1;
    const isSubsequent = next.blitzCountThisSession >= 2;
    let tag: SkillTag;
    if (isSubsequent && rng() < 0.5) {
      const candidates = filterByDiversity(ENDLESS_SKILL_TAGS, next.recentTags, next.recentFamilies);
      const sel = selectAdaptiveTag(statsMap, rng, nowMs, candidates);
      tag = sel.tag;
    } else {
      tag = pickComfortTag(statsMap, next, rng);
    }
    pushHistory(next, tag);
    return { tag, kind: 'blitz', cardMult: 2, state: next };
  }

  // 3. Miss Softball Recovery (1 on miss, 2 on consecutive double-miss)
  if (next.softballRemaining > 0) {
    next.softballRemaining -= 1;
    const tag = pickComfortTag(statsMap, next, rng);
    pushHistory(next, tag);
    return { tag, kind: 'softball', cardMult: 1, state: next };
  }

  // 4. PRD Golden Card check (only on normal eligible turns)
  if (next.goldenCooldown > 0) {
    next.goldenCooldown -= 1;
  } else {
    next.goldenPrdN += 1;
    const prob = goldenTriggerProbability(next.goldenPrdN);
    if (rng() < prob) {
      next.goldenPrdN = 0;
      next.goldenCooldown = GOLDEN_COOLDOWN_QS;

      // 65% chance Redemption Gold from ripe retest queue (respecting 3-Q cooldown)
      const ripeIdx = next.retestQueue.findIndex(
        (r) => r.readyAtQ <= next.questionIndex && !recentCooldown.has(r.tag)
      );
      let tag: SkillTag;
      if (ripeIdx >= 0 && rng() < 0.65) {
        tag = next.retestQueue.splice(ripeIdx, 1)[0].tag;
      } else {
        const shortcuts: SkillTag[] = [
          'sq_ending_5',
          'mul_friendly_5_25',
          'mul_near_10_11',
          'comp_diff_squares',
          'comp_missing_operand',
          'daily_change_int',
          'daily_unit_split',
          'comp_frac_pct_anchor',
        ];
        const unlocked = getUnlockedMaxTier(statsMap, ENDLESS_SKILL_TAGS);
        const tierOk = shortcuts.filter((t) => SKILL_TIERS[t] <= Math.max(2, unlocked));
        const eligible = filterByDiversity(tierOk, next.recentTags, next.recentFamilies);
        tag = eligible[Math.floor(rng() * eligible.length)] ?? 'sq_ending_5';
      }
      pushHistory(next, tag);
      return { tag, kind: 'golden', cardMult: 3, state: next };
    }
  }

  // 5. In-session ripe retest (~5 Qs after miss, delayed if on 3-Q cooldown)
  const ripeIdx = next.retestQueue.findIndex(
    (r) => r.readyAtQ <= next.questionIndex && !recentCooldown.has(r.tag)
  );
  if (ripeIdx >= 0) {
    const tag = next.retestQueue.splice(ripeIdx, 1)[0].tag;
    pushHistory(next, tag);
    return { tag, kind: 'retest', cardMult: 1, state: next };
  }

  // 6. Cross-session expanding spaced-repetition follow-up (24h -> 3d -> 7d)
  const crossDueRaw = ENDLESS_SKILL_TAGS.filter((t) => {
    const s = statsMap.get(t);
    return s && s.nextRetestAt > 0 && s.nextRetestAt <= nowMs && !recentCooldown.has(t);
  });
  if (crossDueRaw.length > 0 && rng() < 0.35) {
    const crossFiltered = filterByDiversity(crossDueRaw, next.recentTags, next.recentFamilies);
    const tag = crossFiltered[Math.floor(rng() * crossFiltered.length)];
    pushHistory(next, tag);
    return { tag, kind: 'retest', cardMult: 1, state: next };
  }

  // 7. Standard adaptive selection with full rolling diversity filter
  const candidates = filterByDiversity(ENDLESS_SKILL_TAGS, next.recentTags, next.recentFamilies);
  const sel = selectAdaptiveTag(statsMap, rng, nowMs, candidates);
  pushHistory(next, sel.tag);
  return { tag: sel.tag, kind: 'normal', cardMult: 1, state: next };
}

export interface FlowOutcomeInput {
  tag: SkillTag;
  kind: FlowCardKind;
  isCorrect: boolean;
  isFast: boolean;
  firstTryClean: boolean;
}

export interface FlowOutcomeResult {
  state: FlowState;
  triggeredBlitz: boolean;
  completedBlitz: boolean;
  blitzAllFastClean: boolean;
  audioNoteIndex: number; // 0..11 (C4-B4 chromatic Shepard loop)
  playBlitzSound: boolean;
  toast: string | null;
}

export function recordFlowOutcome(
  prev: FlowState,
  input: FlowOutcomeInput
): FlowOutcomeResult {
  const next: FlowState = {
    ...prev,
    questionIndex: prev.questionIndex + 1,
    retestQueue: [...prev.retestQueue],
  };

  let triggeredBlitz = false;
  let completedBlitz = false;
  let blitzAllFastClean = false;
  let playBlitzSound = false;
  let toast: string | null = null;
  let audioNoteIndex = 0;

  if (!input.isCorrect) {
    next.consecutiveMisses += 1;
    // Audit patch: 1 softball on single miss, 2 on consecutive double-miss; 0 on slow grind
    next.softballRemaining = next.consecutiveMisses >= 2 ? 2 : 1;
    next.mRunIdx = computeMissRunIdx(next.mRunIdx);
    next.audioStep = 0;
    next.audioOctaveAlt = false;

    // Schedule sibling retest ~5 questions later (avoid duplicate queued tag)
    if (!next.retestQueue.some((r) => r.tag === input.tag)) {
      next.retestQueue.push({
        tag: input.tag,
        readyAtQ: next.questionIndex + 5,
      });
    }

    return {
      state: next,
      triggeredBlitz,
      completedBlitz,
      blitzAllFastClean,
      audioNoteIndex: 0,
      playBlitzSound: false,
      toast: null,
    };
  }

  // Correct solve
  next.consecutiveMisses = 0;

  // Seamless 12-tone Shepard Loop (C4–B4 wraps endlessly without ceiling fatigue)
  audioNoteIndex = ((next.audioStep % 12) + 12) % 12;
  next.audioStep = (audioNoteIndex + 1) % 12;

  // Climb live run multiplier on clean solve
  if (input.firstTryClean) {
    next.mRunIdx = Math.min(RUN_MULTIPLIER_LADDER.length - 1, next.mRunIdx + 1);
  }

  if (input.kind === 'blitz') {
    if (input.firstTryClean && input.isFast) {
      next.blitzCleanFastCount += 1;
    }
    if (next.blitzRemaining === 0) {
      completedBlitz = true;
      blitzAllFastClean = next.blitzCleanFastCount >= next.blitzLengthCurrent;
      toast = blitzAllFastClean ? '🔥 Flawless BLITZ bonus!' : '⚡ BLITZ complete!';
      next.blitzCleanFastCount = 0;
    }
  } else {
    // Charge dual-regime Surge bar (never drains on miss)
    const chargeCfg = next.blitzCountThisSession === 0 ? FIRST_BLITZ_CHARGE : LATER_BLITZ_CHARGE;
    const gain =
      input.kind === 'golden'
        ? chargeCfg.golden
        : input.isFast && input.firstTryClean
          ? chargeCfg.fast
          : chargeCfg.normal;

    next.surgePct = Math.min(100, next.surgePct + gain);
    if (next.surgePct >= 100) {
      next.surgePct = 0;
      next.blitzCountThisSession += 1;
      const len = next.blitzCountThisSession === 1 ? FIRST_BLITZ_LENGTH : LATER_BLITZ_LENGTH;
      next.blitzLengthCurrent = len;
      next.blitzRemaining = len;
      next.blitzCleanFastCount = 0;
      triggeredBlitz = true;
      playBlitzSound = true;
      toast = `🔥 ${len}-Q BLITZ!`;
    } else if (input.kind === 'golden') {
      toast = '⚡ Golden Card · 3× Sparks!';
    }
  }

  return {
    state: next,
    triggeredBlitz,
    completedBlitz,
    blitzAllFastClean,
    audioNoteIndex,
    playBlitzSound,
    toast,
  };
}

export function getPersistedFlowFields(state: FlowState): PersistedFlowFields {
  return {
    surgePct: state.surgePct,
    goldenPrdN: state.goldenPrdN,
    mRunIdx: state.mRunIdx,
  };
}
