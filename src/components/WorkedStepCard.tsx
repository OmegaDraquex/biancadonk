import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import type { WorkedSolution } from '@/engine/types';
import { NUM_FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { pressAction } from '@/utils/press';

interface WorkedStepCardProps {
  prompt?: string;
  solution: WorkedSolution;
  compact?: boolean;
  onPracticeSimilar?: () => void;
}

/**
 * Strict 3-tier type scale (11sp / 14sp / 22sp) Show How card:
 *   - Always displays original prompt (e.g. "424 × 68") above strategy header
 *   - Violet mode accent (#A78BFA) distinguishes explanation mode from active solve
 *   - Progressive "Show breakdown ▾" toggle reveals granular place-value sub-chunks
 *   - Uniform thousands commas & operator spacing everywhere
 */
export function WorkedStepCard({
  prompt,
  solution,
  onPracticeSimilar,
}: WorkedStepCardProps) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);

  const displayPrompt = (prompt ?? solution.prompt ?? '').replace(/\n/g, ' · ');
  const hasBreakdown = (solution.breakdownSteps?.length ?? 0) > 0;

  return (
    <View style={styles.outerWrap}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.bg.surface,
            borderColor: theme.border.strong,
          },
        ]}
      >
        {/* Original Problem Prompt + Strategy Subtitle */}
        <View style={[styles.header, { borderBottomColor: theme.border.subtle }]}>
          {displayPrompt.length > 0 && (
            <Text style={[styles.promptTitle, { color: theme.text.primary }]} numberOfLines={2}>
              {displayPrompt}
            </Text>
          )}
          <Text style={[styles.strategyLabel, { color: theme.showHowAccent }]}>
            {solution.strategyTitle}
          </Text>
        </View>

        {/* Core 2–3 Step Path */}
        <View style={styles.steps}>
          {solution.steps.map((step, i) => (
            <View
              key={i}
              style={[
                styles.stepRow,
                { borderLeftColor: theme.showHowAccent },
              ]}
            >
              <View style={styles.stepTopLine}>
                <Text style={[styles.expr, { color: theme.text.primary }]}>
                  {step.expression}
                </Text>
                <Text style={[styles.result, { color: theme.state.fluent }]}>
                  → {step.resultText}
                </Text>
              </View>
              <Text style={[styles.note, { color: theme.text.secondary }]}>
                {step.note}
              </Text>
            </View>
          ))}
        </View>

        {/* Optional Progressive Breakdown Toggle */}
        {hasBreakdown && (
          <View style={[styles.breakdownWrap, { borderTopColor: theme.border.subtle }]}>
            <Pressable
              {...pressAction(() => setExpanded((v) => !v))}
              style={styles.breakdownToggle}
              accessibilityRole="button"
            >
              <Text style={[styles.breakdownToggleText, { color: theme.showHowAccent }]}>
                {expanded ? 'Hide breakdown' : 'Show breakdown'}
              </Text>
              {expanded ? (
                <ChevronUp size={15} color={theme.showHowAccent} />
              ) : (
                <ChevronDown size={15} color={theme.showHowAccent} />
              )}
            </Pressable>

            {expanded && (
              <View style={styles.breakdownList}>
                {solution.breakdownSteps!.map((b, i) => (
                  <View
                    key={i}
                    style={[styles.breakdownItem, { backgroundColor: theme.bg.elevated }]}
                  >
                    <Text style={[styles.expr, { color: theme.text.primary }]}>
                      {b.expression}
                    </Text>
                    <Text style={[styles.note, { color: theme.text.secondary }]}>
                      {b.note} → {b.resultText}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Answer Footer */}
        <View style={[styles.footer, { borderTopColor: theme.border.subtle }]}>
          <Text style={[styles.footerLabel, { color: theme.text.muted }]}>ANSWER</Text>
          <Text style={[styles.footerVal, { color: theme.text.primary }]}>
            {solution.finalText}
          </Text>
        </View>
      </View>

      {onPracticeSimilar && (
        <Pressable
          {...pressAction(onPracticeSimilar)}
          style={({ pressed }) => [styles.similarBtn, { opacity: pressed ? 0.65 : 1 }]}
          accessibilityRole="button"
        >
          <Text style={[styles.similarText, { color: theme.text.secondary }]}>
            Practice similar
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    width: '100%',
    gap: 4,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 10,
    gap: 4,
  },
  promptTitle: {
    fontFamily: NUM_FONT,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  strategyLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  steps: {
    gap: 12,
  },
  stepRow: {
    borderLeftWidth: 2,
    paddingLeft: 12,
    gap: 3,
  },
  stepTopLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 6,
  },
  expr: {
    fontFamily: NUM_FONT,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  result: {
    fontFamily: NUM_FONT,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  note: {
    fontSize: 11,
    lineHeight: 15,
  },
  breakdownWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 4,
  },
  breakdownToggle: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  breakdownToggleText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  breakdownList: {
    gap: 6,
    paddingBottom: 4,
  },
  breakdownItem: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  footerVal: {
    fontFamily: NUM_FONT,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  similarBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  similarText: {
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
