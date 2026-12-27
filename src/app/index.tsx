import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { ArrowRight, ChevronRight, HelpCircle, Settings, Sparkles, Zap } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { soundEngine } from '@/audio/soundEngine';
import { NumericKeypad } from '@/components/NumericKeypad';
import { SettingsModal } from '@/components/SettingsModal';
import { StimulusDisplay } from '@/components/StimulusDisplay';
import { VaultModal } from '@/components/VaultModal';
import { WorkedStepCard } from '@/components/WorkedStepCard';
import {
  getEconomyState,
  getOwnedCollectibles,
  getPersistedFlow,
  getSkillStatsMap,
  recordEndlessAttemptAtomic,
  resetAllProgress,
} from '@/db/repositories';
import {
  classifyPaceBand,
  computeAfkCapMs,
  computeDynamicTargetMs,
  computeProblemPriorMs,
  getUnlockedMaxTier,
} from '@/engine/adaptive';
import {
  computeCapsuleCost,
  computeSparksEarned,
  formatCompactSparks,
  formatMultiplierFromBps,
} from '@/engine/economy';
import {
  createInitialFlowState,
  getPersistedFlowFields,
  getRunMultiplier,
  recordFlowOutcome,
  selectNextFlowPick,
  type FlowState,
} from '@/engine/flowDirector';
import {
  createRng,
  generateDistinctProblemForTag,
} from '@/engine/generator';
import {
  applyKeyPress,
  createKeypadState,
  detectNearMiss,
  type KeyEvent,
  type KeypadState,
} from '@/engine/keypadLogic';
import { explainProblem } from '@/engine/strategies';
import type {
  EconomyState,
  FlowCardKind,
  InputMode,
  NearMissInfo,
  OwnedCollectible,
  Problem,
  SkillStat,
  SkillTag,
  WorkedSolution,
} from '@/engine/types';
import { useSettingsStore } from '@/store/settingsStore';
import { NUM_FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { pressAction } from '@/utils/press';

const PROMPT_DEDUP_CAP = 40;

function extractFactPair(problem: Problem): [number, number] | null {
  if (problem.operation === 'mul' && problem.operands.length === 2) {
    const [a, b] = problem.operands;
    if (a >= 2 && a <= 12 && b >= 2 && b <= 12) return [a, b];
  }
  if (problem.operation === 'div' && problem.operands.length === 2) {
    const [, divisor] = problem.operands;
    const quotient = problem.expectedAnswer;
    if (divisor >= 2 && divisor <= 12 && quotient >= 2 && quotient <= 12) {
      return [divisor, quotient];
    }
  }
  return null;
}

export default function EndlessTrainerScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const showDesktopFrame = isWeb && windowWidth > 500;
  const showKeyboardHint = isWeb && windowWidth >= 600;
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const autoAdvanceIntegers = useSettingsStore((s) => s.autoAdvanceIntegers);
  const leftHandedKeypad = useSettingsStore((s) => s.leftHandedKeypad);

  const rngRef = useRef(createRng());
  const statsMapRef = useRef<Map<SkillTag, SkillStat>>(getSkillStatsMap());
  const flowRef = useRef<FlowState>(createInitialFlowState(getPersistedFlow()));
  const econRef = useRef<EconomyState>(getEconomyState());
  const recentPromptsRef = useRef<string[]>([]);
  const problemStartRef = useRef<number>(Date.now());
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevTierRef = useRef<number>(getUnlockedMaxTier(statsMapRef.current));

  const recordPromptKey = useCallback((tag: SkillTag, prompt: string) => {
    const key = `${tag}::${prompt}`;
    recentPromptsRef.current = [...recentPromptsRef.current, key].slice(-PROMPT_DEDUP_CAP);
  }, []);

  const buildNext = useCallback(() => {
    const pick = selectNextFlowPick(flowRef.current, statsMapRef.current, rngRef.current);
    flowRef.current = pick.state;
    const prob = generateDistinctProblemForTag(pick.tag, rngRef.current, recentPromptsRef.current);
    recordPromptKey(pick.tag, prob.prompt);
    problemStartRef.current = Date.now();
    return { problem: prob, flowKind: pick.kind, cardMult: pick.cardMult, tag: pick.tag };
  }, [recordPromptKey]);

  const initialRef = useRef<ReturnType<typeof buildNext> | null>(null);
  if (!initialRef.current) {
    initialRef.current = buildNext();
  }

  const [problem, setProblem] = useState<Problem>(initialRef.current.problem);
  const [flowKind, setFlowKind] = useState<FlowCardKind>(initialRef.current.flowKind);
  const [cardMult, setCardMult] = useState<number>(initialRef.current.cardMult);
  const [activeTag, setActiveTag] = useState<SkillTag>(initialRef.current.tag);
  const [keypad, setKeypad] = useState<KeypadState>(createKeypadState);
  const [solution, setSolution] = useState<WorkedSolution | null>(null);
  const [nearMiss, setNearMiss] = useState<NearMissInfo | null>(null);
  const [economy, setEconomy] = useState<EconomyState>(econRef.current);
  const [owned, setOwned] = useState<OwnedCollectible[]>(() => getOwnedCollectibles());
  const [surgePct, setSurgePct] = useState<number>(flowRef.current.surgePct);
  const [blitzRemaining, setBlitzRemaining] = useState<number>(flowRef.current.blitzRemaining);
  const [runMult, setRunMult] = useState<number>(getRunMultiplier(flowRef.current));
  const [toast, setToast] = useState<string | null>(null);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const capsuleCost = computeCapsuleCost(economy.mPersistBps);
  const capsuleReady = economy.sparks >= capsuleCost;
  const pillFillPct = Math.min(100, Math.round((economy.sparks / Math.max(1, capsuleCost)) * 100));

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1300);
  }, []);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const advanceToNext = useCallback(() => {
    const next = buildNext();
    setProblem(next.problem);
    setFlowKind(next.flowKind);
    setCardMult(next.cardMult);
    setActiveTag(next.tag);
    setKeypad(createKeypadState());
    setSolution(null);
    setNearMiss(null);
    setBlitzRemaining(flowRef.current.blitzRemaining);
  }, [buildNext]);

  const advanceToSimilar = useCallback(
    (tag: SkillTag) => {
      const prob = generateDistinctProblemForTag(tag, rngRef.current, recentPromptsRef.current);
      recordPromptKey(tag, prob.prompt);
      problemStartRef.current = Date.now();
      setProblem(prob);
      setFlowKind('normal');
      setCardMult(1);
      setActiveTag(tag);
      setKeypad(createKeypadState());
      setSolution(null);
      setNearMiss(null);
    },
    [recordPromptKey]
  );

  const isDecimalOrSigned = problem.decimalPlaces > 0 || problem.allowNegative;
  const inputMode: InputMode = !autoAdvanceIntegers || isDecimalOrSigned ? 'submit' : 'auto_advance';

  const commitOutcome = useCallback(
    (params: {
      isCorrect: boolean;
      userAnswer: string;
      inputMode: InputMode | 'show_how';
      firstTryClean: boolean;
    }) => {
      const nowMs = Date.now();
      const rawMs = Math.max(100, nowMs - problemStartRef.current);
      const priorMs = computeProblemPriorMs(problem, params.inputMode === 'submit');
      const targetMs = computeDynamicTargetMs(priorMs, statsMapRef.current.get(activeTag));
      const clampedMs = Math.min(rawMs, computeAfkCapMs(priorMs));
      const pace = classifyPaceBand(clampedMs, targetMs, params.firstTryClean);
      const isFast = pace === 'fast';

      const curEcon = econRef.current;
      const curRunMult = getRunMultiplier(flowRef.current);

      const flowOut = recordFlowOutcome(flowRef.current, {
        tag: activeTag,
        kind: flowKind,
        isCorrect: params.isCorrect,
        isFast,
        firstTryClean: params.firstTryClean,
      });
      flowRef.current = flowOut.state;

      let sparksEarned = computeSparksEarned({
        tier: problem.tier,
        isCorrect: params.isCorrect,
        isFast,
        mPersistBps: curEcon.mPersistBps,
        mRun: curRunMult,
        activeBoost: curEcon.activeBoost,
        cardMult,
      });

      // BLITZ completion bonus Sparks
      if (flowOut.completedBlitz) {
        const capCost = computeCapsuleCost(curEcon.mPersistBps);
        const bonusFrac = flowOut.blitzAllFastClean ? 0.25 : 0.15;
        sparksEarned += Math.round(capCost * bonusFrac);
      }

      const nextEcon = recordEndlessAttemptAtomic({
        attempt: {
          timestamp: nowMs,
          operation: problem.operation,
          prompt: problem.prompt,
          expectedAnswer: problem.expectedAnswer,
          expectedText: problem.expectedText,
          userAnswer: params.userAnswer,
          isCorrect: params.isCorrect,
          responseMs: clampedMs,
          rawResponseMs: rawMs,
          targetMs,
          firstTryClean: params.firstTryClean,
          inputMode: params.inputMode,
          flowKind,
          skillTags: problem.skillTags,
          strategyId: problem.recommendedStrategyId,
          sparksEarned,
        },
        factPair: extractFactPair(problem),
        sparksDelta: sparksEarned,
        consumeBoost: params.isCorrect && curEcon.activeBoost !== null,
        flow: getPersistedFlowFields(flowOut.state),
      });

      econRef.current = nextEcon;
      setEconomy(nextEcon);
      statsMapRef.current = getSkillStatsMap();
      setSurgePct(flowOut.state.surgePct);
      setBlitzRemaining(flowOut.state.blitzRemaining);
      setRunMult(getRunMultiplier(flowOut.state));

      // Tier unlock micro-toast
      const unlocked = getUnlockedMaxTier(statsMapRef.current);
      if (unlocked > prevTierRef.current) {
        prevTierRef.current = unlocked;
        showToast(`★ Tier ${unlocked} unlocked!`);
      } else if (flowOut.toast) {
        showToast(flowOut.toast);
      } else if (params.isCorrect && isFast && params.firstTryClean) {
        showToast(`+${sparksEarned.toLocaleString('en-US')} ✦`);
      }

      // Sensory juice
      if (params.isCorrect) {
        if (flowOut.playBlitzSound) {
          soundEngine.playBlitz(soundEnabled);
        } else {
          soundEngine.playNote(flowOut.audioNoteIndex, soundEnabled);
        }
        if (hapticsEnabled && Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      } else {
        soundEngine.playMiss(soundEnabled);
        if (hapticsEnabled && Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        }
      }
    },
    [activeTag, cardMult, flowKind, hapticsEnabled, problem, showToast, soundEnabled]
  );

  const handleKeyPress = useCallback(
    (event: KeyEvent) => {
      if (solution !== null || keypad.status !== 'typing') return;

      const next = applyKeyPress(keypad, event, inputMode, problem);
      setKeypad(next);

      if (next.status === 'solved') {
        commitOutcome({
          isCorrect: true,
          userAnswer: next.buffer,
          inputMode,
          firstTryClean: !next.hadCorrection,
        });
        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = setTimeout(() => {
          advanceTimerRef.current = null;
          advanceToNext();
        }, 140);
      } else if (next.status === 'wrong') {
        const nm = detectNearMiss(next.buffer, problem);
        setNearMiss(nm);
        setSolution(explainProblem(problem));
        commitOutcome({
          isCorrect: false,
          userAnswer: next.buffer,
          inputMode,
          firstTryClean: false,
        });
      }
    },
    [advanceToNext, commitOutcome, inputMode, keypad, problem, solution]
  );

  const revealShowHow = useCallback(() => {
    if (solution !== null || keypad.status !== 'typing') return;
    setNearMiss(null);
    setSolution(explainProblem(problem));
    commitOutcome({
      isCorrect: false,
      userAnswer: keypad.buffer || 'show_how',
      inputMode: 'show_how',
      firstTryClean: false,
    });
  }, [commitOutcome, keypad.buffer, keypad.status, problem, solution]);

  const handleResetAll = () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    resetAllProgress();
    recentPromptsRef.current = [];
    statsMapRef.current = getSkillStatsMap();
    flowRef.current = createInitialFlowState();
    econRef.current = getEconomyState();
    prevTierRef.current = 1;
    setEconomy(econRef.current);
    setOwned([]);
    setSurgePct(0);
    setRunMult(1.0);
    setBlitzRemaining(0);
    advanceToNext();
    showToast('Progress reset');
  };

  const isBlitz = flowKind === 'blitz';
  const surgeColor = isBlitz ? '#38BDF8' : '#34D399';
  const runMultLabel = `${runMult % 1 === 0 ? runMult.toFixed(0) : runMult.toFixed(2)}×`;

  // Physical keyboard support on web (desktop & iPad keyboards)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (vaultOpen || settingsOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (k >= '0' && k <= '9') {
        e.preventDefault();
        e.stopPropagation();
        handleKeyPress({ type: 'digit', value: k });
      } else if (k === '.' && problem.decimalPlaces > 0) {
        e.preventDefault();
        e.stopPropagation();
        handleKeyPress({ type: 'dot' });
      } else if (k === '-' && problem.allowNegative) {
        e.preventDefault();
        e.stopPropagation();
        handleKeyPress({ type: 'negate' });
      } else if (k === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        handleKeyPress({ type: 'backspace' });
      } else if (k === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleKeyPress({ type: 'clear' });
      } else if (k === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (solution !== null) {
          advanceToNext();
        } else if (inputMode === 'submit') {
          handleKeyPress({ type: 'submit' });
        }
      } else if (k === '?') {
        e.preventDefault();
        e.stopPropagation();
        if (solution === null) {
          if (isBlitz) {
            showToast('Hold Show How to reveal (ends 2×)');
          } else {
            revealShowHow();
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    advanceToNext,
    handleKeyPress,
    inputMode,
    isBlitz,
    problem.allowNegative,
    problem.decimalPlaces,
    revealShowHow,
    settingsOpen,
    showToast,
    solution,
    vaultOpen,
  ]);

  return (
    <View style={[styles.outerBackdrop, { backgroundColor: theme.bg.canvas }]}>
      <View
        style={[
          styles.screen,
          showDesktopFrame && [
            styles.desktopShell,
            { borderLeftColor: theme.border.subtle, borderRightColor: theme.border.subtle },
          ],
          {
            backgroundColor: theme.bg.canvas,
            paddingTop: Math.max(insets.top, isWeb ? 10 : 8),
            paddingBottom: Math.max(insets.bottom, isWeb ? 10 : 12),
          },
        ]}
      >
      {/* Ultra-minimal Top Bar (48dp invisible hit boxes, Violet capsule-ready pill, zero pulse) */}
      <View style={styles.topBar}>
        <Pressable
          {...pressAction(() => setVaultOpen(true))}
          accessibilityRole="button"
          accessibilityLabel="Open Vault"
          style={styles.pillHitTarget}
        >
          <View
            style={[
              styles.econPill,
              {
                backgroundColor: capsuleReady ? theme.violet.fill : theme.bg.surface,
                borderColor: capsuleReady ? theme.violet.border : theme.border.subtle,
              },
            ]}
          >
            <Sparkles
              size={14}
              color={capsuleReady ? theme.violet.border : theme.accent.primary}
            />
            <Text
              style={[
                styles.sparksNum,
                { color: capsuleReady ? theme.violet.text : theme.text.primary },
              ]}
            >
              {formatCompactSparks(economy.sparks)}
            </Text>
            <Text
              style={[
                styles.multText,
                { color: capsuleReady ? theme.violet.subMult : theme.text.muted },
              ]}
            >
              {formatMultiplierFromBps(economy.mPersistBps)}
            </Text>
            {economy.activeBoost && economy.activeBoost.remainingQuestions > 0 && (
              <View style={[styles.boostChip, { backgroundColor: theme.accent.soft }]}>
                <Zap size={10} color={theme.accent.primary} />
                <Text style={[styles.boostChipText, { color: theme.accent.primary }]}>
                  {economy.activeBoost.remainingQuestions}
                </Text>
              </View>
            )}
            {capsuleReady && <View style={[styles.readyDot, { backgroundColor: theme.violet.border }]} />}
            <ChevronRight
              size={14}
              color={capsuleReady ? theme.violet.text : theme.text.muted}
            />

            {/* Quiet 2dp bottom capsule fill bar */}
            <View style={styles.pillProgressTrack}>
              <View
                style={[
                  styles.pillProgressFill,
                  {
                    width: `${pillFillPct}%`,
                    backgroundColor: capsuleReady ? theme.violet.border : theme.accent.primary,
                  },
                ]}
              />
            </View>
          </View>
        </Pressable>

        <View style={styles.topRight}>
          <Text
            style={[
              styles.runPill,
              { color: runMult >= 2 ? theme.accent.primary : theme.text.muted },
            ]}
          >
            {runMultLabel}
          </Text>
          <Pressable
            {...pressAction(() => setSettingsOpen(true))}
            accessibilityRole="button"
            accessibilityLabel="Open Settings"
            style={styles.gearHitTarget}
          >
            <View
              style={[
                styles.gearBtn,
                {
                  backgroundColor: theme.bg.surface,
                  borderColor: theme.border.subtle,
                },
              ]}
            >
              <Settings size={18} color={theme.text.secondary} />
            </View>
          </Pressable>
        </View>
      </View>

      {/* 3px Surge Bar (fills toward 5-Q / 4-Q BLITZ) */}
      <View style={[styles.surgeTrack, { backgroundColor: theme.state.unseen }]}>
        <View
          style={[
            styles.surgeFill,
            {
              width: `${isBlitz ? 100 : Math.min(100, Math.round(surgePct))}%`,
              backgroundColor: surgeColor,
            },
          ]}
        />
      </View>

      {/* Active Solve Stage vs. Show How Stage */}
      {solution === null ? (
        <>
          <View style={styles.activeStage}>
            <View style={styles.toastSlot}>
              {toast && (
                <View
                  style={[
                    styles.toastPill,
                    { backgroundColor: theme.bg.elevated, borderColor: theme.border.strong },
                  ]}
                >
                  <Text style={[styles.toastText, { color: theme.text.primary }]}>{toast}</Text>
                </View>
              )}
            </View>

            {/* Bottom-up anchor shrinks ? -> Row 0 eye travel */}
            <View style={styles.solvingWrap}>
              <StimulusDisplay
                problem={problem}
                keypad={keypad}
                flowKind={flowKind}
                blitzRemaining={blitzRemaining}
                runMult={runMult}
              />

              <Pressable
                {...pressAction(() => {
                  if (isBlitz) {
                    showToast('Hold Show How to reveal (ends 2×)');
                  } else {
                    revealShowHow();
                  }
                })}
                onLongPress={() => {
                  if (isBlitz) revealShowHow();
                }}
                delayLongPress={300}
                accessibilityRole="button"
                accessibilityLabel={isBlitz ? 'Hold to show solution (ends 2x)' : 'Show How'}
                style={({ pressed }) => [
                  styles.showHowBtn,
                  { opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <HelpCircle size={15} color={theme.text.muted} />
                <Text style={[styles.showHowText, { color: theme.text.muted }]}>
                  {isBlitz ? 'Show How (ends 2×)' : 'Show How'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Fixed Zero-Shift 4-Column Calculator Keypad */}
          <NumericKeypad
            inputMode={inputMode}
            allowDecimal={problem.decimalPlaces > 0}
            allowNegative={problem.allowNegative}
            leftHanded={leftHandedKeypad}
            onKeyPress={handleKeyPress}
          />
          {showKeyboardHint && (
            <Text style={[styles.kbdHint, { color: theme.text.muted }]}>
              Keyboard: 0–9 · Enter submit · Backspace · Esc clear · ? show how
            </Text>
          )}
        </>
      ) : (
        /* Show How Mode: dead keypad completely UNMOUNTED, Next → pinned to thumb zone */
        <View style={styles.showHowScreen}>
          <ScrollView
            style={{ flex: 1, width: '100%' }}
            contentContainerStyle={styles.revealScroll}
            showsVerticalScrollIndicator={false}
          >
            {nearMiss && (
              <View style={styles.nearMissPill}>
                <Text style={styles.nearMissText}>{nearMiss.label}</Text>
              </View>
            )}
            <WorkedStepCard
              prompt={problem.prompt}
              solution={solution}
              onPracticeSimilar={() => advanceToSimilar(activeTag)}
            />
          </ScrollView>

          <View style={styles.nextFooter}>
            <Pressable
              {...pressAction(advanceToNext)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.nextBtn,
                {
                  backgroundColor: theme.accent.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.nextText, { color: theme.text.inverse }]}>Next</Text>
              <ArrowRight size={19} color={theme.text.inverse} />
            </Pressable>
          </View>
        </View>
      )}

      {/* Lightweight Vault Overlay */}
      <VaultModal
        visible={vaultOpen}
        economy={economy}
        owned={owned}
        onEconomyChange={(nextEcon, nextOwned) => {
          econRef.current = nextEcon;
          setEconomy(nextEcon);
          setOwned(nextOwned);
        }}
        onRefreshOwned={() => getOwnedCollectibles()}
        onClose={() => setVaultOpen(false)}
      />

      {/* Lightweight Settings + Attributions Overlay */}
      <SettingsModal
        visible={settingsOpen}
        onResetAll={handleResetAll}
        onClose={() => setSettingsOpen(false)}
      />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerBackdrop: {
    flex: 1,
    width: '100%',
  },
  screen: {
    flex: 1,
    width: '100%',
  },
  desktopShell: {
    maxWidth: 460,
    alignSelf: 'center',
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  kbdHint: {
    fontSize: 10.5,
    textAlign: 'center',
    paddingTop: 2,
    paddingBottom: 2,
    opacity: 0.85,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    minHeight: 52,
  },
  pillHitTarget: {
    minHeight: 48,
    justifyContent: 'center',
  },
  econPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    height: 36,
    overflow: 'hidden',
  },
  sparksNum: {
    fontFamily: NUM_FONT,
    fontSize: 13.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  multText: {
    fontFamily: NUM_FONT,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  boostChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  boostChipText: {
    fontFamily: NUM_FONT,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  readyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pillProgressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  pillProgressFill: {
    height: 2,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  runPill: {
    fontFamily: NUM_FONT,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  gearHitTarget: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surgeTrack: {
    width: '100%',
    height: 3,
  },
  surgeFill: {
    height: 3,
  },
  activeStage: {
    flex: 1,
    paddingHorizontal: 14,
    justifyContent: 'space-between',
    paddingBottom: 20,
  },
  toastSlot: {
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  toastPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  toastText: {
    fontFamily: NUM_FONT,
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  solvingWrap: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  showHowBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  showHowText: {
    fontSize: 13,
    fontWeight: '600',
  },
  showHowScreen: {
    flex: 1,
    paddingHorizontal: 14,
  },
  revealScroll: {
    paddingTop: 14,
    paddingBottom: 12,
    gap: 10,
  },
  nearMissPill: {
    alignSelf: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: 'rgba(245, 185, 66, 0.14)',
    borderWidth: 1,
    borderColor: '#F5B942',
  },
  nearMissText: {
    fontFamily: NUM_FONT,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FDE68A',
  },
  nextFooter: {
    paddingTop: 8,
    paddingBottom: 6,
  },
  nextBtn: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
  },
  nextText: {
    fontSize: 16,
    fontWeight: '800',
  },
});
