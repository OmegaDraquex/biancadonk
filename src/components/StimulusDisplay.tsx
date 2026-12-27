import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Flame, Sparkles } from 'lucide-react-native';
import type { KeypadState } from '@/engine/keypadLogic';
import type { FlowCardKind, Problem } from '@/engine/types';
import { NUM_FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface StimulusDisplayProps {
  problem: Problem;
  keypad: KeypadState;
  flowKind: FlowCardKind;
  blitzRemaining?: number;
  runMult: number;
}

export function StimulusDisplay({
  problem,
  keypad,
  flowKind,
  blitzRemaining = 0,
  runMult,
}: StimulusDisplayProps) {
  const theme = useTheme();
  const isGolden = flowKind === 'golden';
  const isBlitz = flowKind === 'blitz';
  const hasTwoTier = problem.prompt.includes('\n');
  const [headline, subline] = hasTwoTier ? problem.prompt.split('\n') : [problem.prompt, null];
  const isLongPrompt = headline.length > 16;
  const isDollarPrefix = problem.unitLabel === '$';

  const accentBorder = keypad.errorFlash
    ? theme.state.miss
    : keypad.status === 'solved'
      ? theme.state.automatic
      : isGolden
        ? theme.rarity.gold
        : isBlitz
          ? '#38BDF8'
          : runMult >= 2.5
            ? theme.accent.primary
            : theme.border.strong;

  return (
    <View style={styles.wrap}>
      {/* Optional quiet card-state pill */}
      {isGolden ? (
        <View style={styles.goldenBadge}>
          <Sparkles size={13} color={theme.rarity.gold} />
          <Text style={styles.goldenText}>GOLDEN · 3× SPARKS</Text>
        </View>
      ) : isBlitz ? (
        <View style={styles.blitzBadge}>
          <Flame size={13} color="#38BDF8" />
          <Text style={styles.blitzText}>BLITZ · {blitzRemaining + 1} LEFT · 2×</Text>
        </View>
      ) : (
        <View style={styles.badgeSpacer} />
      )}

      {/* Prompt (supports semantic two-tier break e.g. "$250" / "30% off, then 20% off") */}
      <View style={styles.promptBox}>
        <Text
          style={[
            styles.prompt,
            isLongPrompt && styles.promptCompact,
            { color: isGolden ? '#FDE68A' : theme.text.primary },
          ]}
          numberOfLines={2}
          adjustsFontSizeToFit
        >
          {headline}
        </Text>
        {subline && (
          <Text
            style={[styles.subline, { color: theme.text.secondary }]}
            numberOfLines={2}
          >
            {subline}
          </Text>
        )}
      </View>

      {/* Answer Box with fixed '$' prefix when unitLabel === '$' */}
      <View
        style={[
          styles.answerBox,
          {
            backgroundColor: keypad.errorFlash
              ? 'rgba(248, 113, 113, 0.16)'
              : keypad.status === 'solved'
                ? 'rgba(52, 211, 153, 0.16)'
                : isGolden
                  ? 'rgba(245, 185, 66, 0.08)'
                  : isBlitz
                    ? 'rgba(56, 189, 248, 0.08)'
                    : theme.bg.surface,
            borderColor: accentBorder,
            borderWidth: isGolden || isBlitz || keypad.status === 'solved' || keypad.errorFlash ? 2 : 1.5,
          },
        ]}
      >
        {isDollarPrefix && (
          <Text style={[styles.prefixUnit, { color: theme.text.muted }]}>$</Text>
        )}
        <Text
          style={[
            styles.bufferText,
            {
              color: keypad.errorFlash
                ? theme.state.miss
                : keypad.buffer
                  ? theme.text.primary
                  : theme.text.muted,
            },
          ]}
        >
          {keypad.buffer || '?'}
        </Text>
        {problem.unitLabel && !isDollarPrefix && (
          <Text style={[styles.unit, { color: theme.text.muted }]}>
            {problem.unitLabel}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 12,
  },
  badgeSpacer: {
    height: 24,
  },
  goldenBadge: {
    height: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(245, 185, 66, 0.14)',
    borderWidth: 1,
    borderColor: '#F5B942',
  },
  goldenText: {
    fontFamily: NUM_FONT,
    fontSize: 10,
    fontWeight: '700',
    color: '#FDE68A',
    letterSpacing: 0.7,
  },
  blitzBadge: {
    height: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  blitzText: {
    fontFamily: NUM_FONT,
    fontSize: 10,
    fontWeight: '700',
    color: '#BAE6FD',
    letterSpacing: 0.7,
  },
  promptBox: {
    width: '100%',
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  prompt: {
    fontFamily: NUM_FONT,
    fontSize: 44,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  promptCompact: {
    fontSize: 28,
    lineHeight: 34,
  },
  subline: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  answerBox: {
    minWidth: 172,
    height: 60,
    paddingHorizontal: 22,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  prefixUnit: {
    fontFamily: NUM_FONT,
    fontSize: 24,
    fontWeight: '600',
  },
  bufferText: {
    fontFamily: NUM_FONT,
    fontSize: 32,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontFamily: NUM_FONT,
    fontSize: 15,
    fontWeight: '600',
  },
});
