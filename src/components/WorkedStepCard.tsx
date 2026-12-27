import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { WorkedSolution } from '@/engine/types';
import { MONO_FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface WorkedStepCardProps {
  solution: WorkedSolution;
  compact?: boolean;
}

export function WorkedStepCard({ solution, compact = false }: WorkedStepCardProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.bg.surface,
          borderColor: theme.border.subtle,
          padding: compact ? 12 : 16,
        },
      ]}
    >
      <Text style={[styles.title, { color: theme.accent.primary }]}>
        {solution.strategyTitle}
      </Text>

      <View style={styles.steps}>
        {solution.steps.map((step, i) => (
          <View
            key={i}
            style={[
              styles.stepRow,
              { borderLeftColor: theme.border.strong },
            ]}
          >
            <Text style={[styles.expr, { color: theme.text.primary }]}>
              {step.expression}
            </Text>
            <Text style={[styles.note, { color: theme.text.secondary }]}>
              {step.note}
            </Text>
            <Text style={[styles.result, { color: theme.state.fluent }]}>
              → {step.resultText}
            </Text>
          </View>
        ))}
      </View>

      <View style={[styles.footer, { borderTopColor: theme.border.subtle }]}>
        <Text style={[styles.footerLabel, { color: theme.text.muted }]}>Answer</Text>
        <Text style={[styles.footerVal, { color: theme.text.primary }]}>
          {solution.finalText}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  steps: {
    gap: 10,
  },
  stepRow: {
    borderLeftWidth: 2,
    paddingLeft: 10,
    gap: 2,
  },
  expr: {
    fontFamily: MONO_FONT,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  note: {
    fontSize: 12,
  },
  result: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  footerVal: {
    fontFamily: MONO_FONT,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
