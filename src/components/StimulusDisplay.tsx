import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Flame, Sparkles } from 'lucide-react-native';
import type { KeypadState } from '@/engine/keypadLogic';
import type { FlowCardKind, Problem } from '@/engine/types';
import { MONO_FONT } from '@/theme/tokens';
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
  const isLongPrompt = problem.prompt.length > 16;

  const accentBorder = keypad.errorFlash
    ? theme.state.miss
    : keypad.status === 'solved'
      ? theme.state.automatic
      : isGolden
        ? '#F59E0B'
        : isBlitz
          ? '#38BDF8'
          : runMult >= 2.5
            ? theme.accent.primary
            : theme.border.subtle;

  return (
    <View style={styles.wrap}>
      {/* Optional quiet card-state pill */}
      {isGolden ? (
        <View style={styles.goldenBadge}>
          <Sparkles size={13} color="#F59E0B" />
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

      {/* Prompt */}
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
          {problem.prompt}
        </Text>
      </View>

      {/* Answer Box */}
      <View
        style={[
          styles.answerBox,
          {
            backgroundColor: keypad.errorFlash
              ? 'rgba(248, 113, 113, 0.16)'
              : keypad.status === 'solved'
                ? 'rgba(52, 211, 153, 0.16)'
                : isGolden
                  ? 'rgba(245, 158, 11, 0.08)'
                  : isBlitz
                    ? 'rgba(56, 189, 248, 0.08)'
                    : theme.bg.surface,
            borderColor: accentBorder,
            borderWidth: isGolden || isBlitz || keypad.status === 'solved' || keypad.errorFlash ? 2 : 1.5,
          },
        ]}
      >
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
        {problem.unitLabel && keypad.buffer.length > 0 && (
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
    gap: 14,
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
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  goldenText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '700',
    color: '#FBBF24',
    letterSpacing: 0.8,
  },
  blitzBadge: {
    height: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  blitzText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '700',
    color: '#7DD3FC',
    letterSpacing: 0.8,
  },
  promptBox: {
    minHeight: 74,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prompt: {
    fontFamily: MONO_FONT,
    fontSize: 44,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  promptCompact: {
    fontSize: 28,
    lineHeight: 36,
  },
  answerBox: {
    minWidth: 196,
    maxWidth: '90%',
    height: 66,
    paddingHorizontal: 22,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  bufferText: {
    fontFamily: MONO_FONT,
    fontSize: 34,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontFamily: MONO_FONT,
    fontSize: 14,
    fontWeight: '600',
  },
});
