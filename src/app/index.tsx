import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { ArrowRight, HelpCircle, Settings, Sparkles, Zap } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { soundEngine } from '@/audio/soundEngine';
import { syncOnBackgroundIfDirty } from '@/cloud/driveSync';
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
import { createRng, generateProblemForTag } from '@/engine/generator';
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
import { MONO_FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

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

function resolveInputMode(problem: Problem): InputMode {
  return problem.decimalPlaces > 0 || problem.allowNegative ? 'submit' : 'auto_advance';
}

export default function EndlessTrainerScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);

  const rngRef = useRef(createRng());
  const statsMapRef = useRef<Map<SkillTag, SkillStat>>(getSkillStatsMap());
  const flowRef = useRef<FlowState>(createInitialFlowState(getPersistedFlow()));
  const econRef = useRef<EconomyState>(getEconomyState());
  const problemStartRef = useRef<number>(Date.now());
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevTierRef = useRef<number>(getUnlockedMaxTier(statsMapRef.current));

  const buildNext = useCallback(() => {
    const pick = selectNextFlowPick(flowRef.current, statsMapRef.current, rngRef.current);
    flowRef.current = pick.state;
    const prob = generateProblemForTag(pick.tag, rngRef.current);
    problemStartRef.current = Date.now();
    return { problem: prob, flowKind: pick.kind, cardMult: pick.cardMult, tag: pick.tag };
  }, []);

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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1200);
  }, []);

  useEffect(() => {
    const appVersion = Constants.expoConfig?.version ?? '2.0.0-alpha.5';
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        void syncOnBackgroundIfDirty(appVersion);
      }
    });
    return () => {
      sub.remove();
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

  const commitOutcome = useCallback(
    (params: {
      isCorrect: boolean;
      userAnswer: string;
      inputMode: InputMode | 'show_how';
      firstTryClean: boolean;
    }) => {
      const nowMs = Date.now();
      const rawMs = Math.max(100, nowMs - problemStartRef.current);
      const priorMs = problem.priorMs ?? computeProblemPriorMs(problem);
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
        showToast(`+${sparksEarned.toLocaleString()} ✦`);
      }

      // Sensory juice
      if (params.isCorrect) {
        if (flowOut.playBlitzSound) {
          soundEngine.playBlitz(soundEnabled);
        } else {
          soundEngine.playNote(flowOut.audioNoteIndex, soundEnabled);
        }
        if (hapticsEnabled) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      } else {
        soundEngine.playMiss(soundEnabled);
        if (hapticsEnabled) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      }
    },
    [activeTag, cardMult, flowKind, hapticsEnabled, problem, showToast, soundEnabled]
  );

  const inputMode = resolveInputMode(problem);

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

  const handleShowHow = () => {
    if (solution !== null || keypad.status !== 'typing') return;
    setNearMiss(null);
    setSolution(explainProblem(problem));
    commitOutcome({
      isCorrect: false,
      userAnswer: keypad.buffer || 'show_how',
      inputMode: 'show_how',
      firstTryClean: false,
    });
  };

  const handleProgressRestored = () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    useSettingsStore.getState().hydrate();
    statsMapRef.current = getSkillStatsMap();
    flowRef.current = createInitialFlowState(getPersistedFlow());
    econRef.current = getEconomyState();
    prevTierRef.current = getUnlockedMaxTier(statsMapRef.current);
    setEconomy(econRef.current);
    setOwned(getOwnedCollectibles());
    setSurgePct(flowRef.current.surgePct);
    setRunMult(getRunMultiplier(flowRef.current));
    setBlitzRemaining(flowRef.current.blitzRemaining);
    advanceToNext();
    showToast('Cloud save restored!');
  };

  const handleResetAll = () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    resetAllProgress();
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

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: theme.bg.canvas,
          paddingTop: insets.top,
          paddingBottom: Math.max(8, insets.bottom),
        },
      ]}
    >
      {/* Ultra-minimal Top Bar (Sparks/Vault + Settings) */}
      <View style={styles.topBar}>
        <Pressable
          onPressIn={() => setVaultOpen(true)}
          style={({ pressed }) => [
            styles.econPill,
            {
              backgroundColor: capsuleReady ? 'rgba(245, 158, 11, 0.16)' : theme.bg.surface,
              borderColor: capsuleReady ? '#F59E0B' : theme.border.subtle,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Sparkles size={14} color={capsuleReady ? '#FBBF24' : theme.accent.primary} />
          <Text style={[styles.sparksNum, { color: capsuleReady ? '#FDE68A' : theme.text.primary }]}>
            {economy.sparks.toLocaleString()}
          </Text>
          <Text style={[styles.multText, { color: theme.text.muted }]}>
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
        </Pressable>

        <View style={styles.topRight}>
          <Text style={[styles.runPill, { color: runMult >= 2 ? theme.accent.primary : theme.text.muted }]}>
            ×{runMult.toFixed(runMult % 1 === 0 ? 0 : 2)}
          </Text>
          <Pressable
            onPressIn={() => setSettingsOpen(true)}
            style={({ pressed }) => [
              styles.gearBtn,
              {
                backgroundColor: theme.bg.surface,
                borderColor: theme.border.subtle,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <Settings size={17} color={theme.text.secondary} />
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

      {/* Center Stage (Prompt + Inline WorkedStepCard OR Show How) */}
      <View style={styles.stage}>
        <View style={styles.toastSlot}>
          {toast && (
            <View style={[styles.toastPill, { backgroundColor: theme.bg.elevated, borderColor: theme.border.strong }]}>
              <Text style={[styles.toastText, { color: theme.text.primary }]}>{toast}</Text>
            </View>
          )}
        </View>

        {solution === null ? (
          <View style={styles.solvingWrap}>
            <StimulusDisplay
              problem={problem}
              keypad={keypad}
              flowKind={flowKind}
              blitzRemaining={blitzRemaining}
              runMult={runMult}
            />
            <Pressable
              onPressIn={handleShowHow}
              style={({ pressed }) => [styles.showHowBtn, { opacity: pressed ? 0.6 : 0.8 }]}
            >
              <HelpCircle size={14} color={theme.text.muted} />
              <Text style={[styles.showHowText, { color: theme.text.muted }]}>Show How</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView
            style={{ width: '100%' }}
            contentContainerStyle={styles.revealWrap}
            showsVerticalScrollIndicator={false}
          >
            {nearMiss && (
              <View style={styles.nearMissPill}>
                <Text style={styles.nearMissText}>{nearMiss.label}</Text>
              </View>
            )}
            <WorkedStepCard solution={solution} compact />
            <Pressable
              onPressIn={advanceToNext}
              style={({ pressed }) => [
                styles.nextBtn,
                {
                  backgroundColor: theme.accent.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.nextText, { color: theme.text.inverse }]}>Next</Text>
              <ArrowRight size={18} color={theme.text.inverse} />
            </Pressable>
          </ScrollView>
        )}
      </View>

      {/* Fixed Zero-Shift 4×4 Calculator Keypad */}
      <NumericKeypad
        inputMode={inputMode}
        allowDecimal={problem.decimalPlaces > 0}
        allowNegative={problem.allowNegative}
        onKeyPress={handleKeyPress}
        disabled={solution !== null}
      />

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
        onProgressRestored={handleProgressRestored}
        onClose={() => setSettingsOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  econPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sparksNum: {
    fontFamily: MONO_FONT,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  multText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '600',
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
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '700',
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  runPill: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  gearBtn: {
    width: 34,
    height: 34,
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
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  toastSlot: {
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toastPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  toastText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700',
  },
  solvingWrap: {
    width: '100%',
    alignItems: 'center',
    gap: 18,
  },
  showHowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  showHowText: {
    fontSize: 13,
    fontWeight: '600',
  },
  revealWrap: {
    gap: 10,
    paddingVertical: 6,
  },
  nearMissPill: {
    alignSelf: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  nearMissText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700',
    color: '#FBBF24',
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 13,
  },
  nextText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
