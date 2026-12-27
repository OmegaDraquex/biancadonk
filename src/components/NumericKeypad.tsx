import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, Delete } from 'lucide-react-native';
import type { KeyEvent } from '@/engine/keypadLogic';
import type { InputMode } from '@/engine/types';
import { useSettingsStore } from '@/store/settingsStore';
import { NUM_FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { pressAction } from '@/utils/press';

interface NumericKeypadProps {
  inputMode: InputMode;
  allowDecimal: boolean;
  allowNegative: boolean;
  leftHanded?: boolean;
  onKeyPress: (event: KeyEvent) => void;
  disabled?: boolean;
}

/**
 * Fixed 4-column Calculator Keypad:
 *   Col 0-2: 7-8-9 / 4-5-6 / 1-2-3 / [wide 0]-[⌫ (long-press 350ms = Clear All)]
 *   Col 3 utility rail: . / +/− / 2-row ✓ Submit (mirrors left when leftHanded=true)
 * Disabled rail keys use solid high-contrast slate tokens (CR 4.01:1) instead of opacity 0.25.
 */
export function NumericKeypad({
  inputMode,
  allowDecimal,
  allowNegative,
  leftHanded = false,
  onKeyPress,
  disabled = false,
}: NumericKeypadProps) {
  const theme = useTheme();
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);

  const fire = (event: KeyEvent) => {
    if (disabled) return;
    if (hapticsEnabled) {
      Haptics.impactAsync(
        event.type === 'submit' || event.type === 'clear'
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Light
      ).catch(() => {});
    }
    onKeyPress(event);
  };

  const isSubmitMode = inputMode === 'submit';

  const digitKey = (label: string, onPress: () => void, flex = 1) => (
    <Pressable
      key={label}
      {...pressAction(onPress)}
      style={({ pressed }) => [
        styles.digitKey,
        {
          flex,
          backgroundColor: pressed ? theme.bg.elevated : theme.bg.surface,
          borderColor: theme.border.subtle,
        },
      ]}
    >
      <Text style={[styles.digitText, { color: theme.text.primary }]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.bg.canvas,
          flexDirection: leftHanded ? 'row-reverse' : 'row',
        },
      ]}
    >
      {/* Main 3×4 Calculator Digits (X-coordinates locked across int/decimal drills) */}
      <View style={styles.digitGrid}>
        <View style={styles.row}>
          {digitKey('7', () => fire({ type: 'digit', value: '7' }))}
          {digitKey('8', () => fire({ type: 'digit', value: '8' }))}
          {digitKey('9', () => fire({ type: 'digit', value: '9' }))}
        </View>
        <View style={styles.row}>
          {digitKey('4', () => fire({ type: 'digit', value: '4' }))}
          {digitKey('5', () => fire({ type: 'digit', value: '5' }))}
          {digitKey('6', () => fire({ type: 'digit', value: '6' }))}
        </View>
        <View style={styles.row}>
          {digitKey('1', () => fire({ type: 'digit', value: '1' }))}
          {digitKey('2', () => fire({ type: 'digit', value: '2' }))}
          {digitKey('3', () => fire({ type: 'digit', value: '3' }))}
        </View>
        <View style={styles.row}>
          {/* Double-wide 0 eliminates accidental C wipes */}
          {digitKey('0', () => fire({ type: 'digit', value: '0' }), 2)}
          <Pressable
            {...pressAction(() => fire({ type: 'backspace' }))}
            onLongPress={() => fire({ type: 'clear' })}
            delayLongPress={350}
            accessibilityLabel="Backspace. Hold to clear all."
            style={({ pressed }) => [
              styles.digitKey,
              {
                flex: 1,
                backgroundColor: pressed ? theme.bg.elevated : theme.bg.surface,
                borderColor: theme.border.subtle,
              },
            ]}
          >
            <Delete size={22} color={theme.text.secondary} />
          </Pressable>
        </View>
      </View>

      {/* Fixed Utility Rail (always present -> zero layout shift across int/decimal) */}
      <View style={styles.rail}>
        <Pressable
          disabled={!allowDecimal}
          {...pressAction(() => fire({ type: 'dot' }))}
          accessibilityLabel="Decimal point"
          style={({ pressed }) => [
            styles.railKey,
            {
              backgroundColor: allowDecimal
                ? (pressed ? theme.bg.elevated : theme.bg.surface)
                : theme.disabled.keyBg,
              borderColor: allowDecimal ? theme.border.strong : theme.disabled.keyBorder,
            },
          ]}
        >
          <Text
            style={[
              styles.railText,
              { color: allowDecimal ? theme.text.primary : theme.disabled.keyText },
            ]}
          >
            .
          </Text>
        </Pressable>

        <Pressable
          disabled={!allowNegative}
          {...pressAction(() => fire({ type: 'negate' }))}
          accessibilityLabel="Toggle negative sign"
          style={({ pressed }) => [
            styles.railKey,
            {
              backgroundColor: allowNegative
                ? (pressed ? theme.bg.elevated : theme.bg.surface)
                : theme.disabled.keyBg,
              borderColor: allowNegative ? theme.border.strong : theme.disabled.keyBorder,
            },
          ]}
        >
          <Text
            style={[
              styles.railText,
              {
                color: allowNegative ? theme.text.primary : theme.disabled.keyText,
                fontSize: 16,
              },
            ]}
          >
            +/−
          </Text>
        </Pressable>

        <Pressable
          disabled={!isSubmitMode}
          {...pressAction(() => fire({ type: 'submit' }))}
          accessibilityLabel="Submit answer"
          style={({ pressed }) => [
            styles.submitRailKey,
            {
              backgroundColor: isSubmitMode
                ? (pressed ? '#2CC28B' : theme.accent.primary)
                : theme.disabled.keyBg,
              borderColor: isSubmitMode ? theme.accent.primary : theme.disabled.keyBorder,
            },
          ]}
        >
          <Check
            size={26}
            color={isSubmitMode ? theme.text.inverse : theme.disabled.keyText}
            strokeWidth={2.8}
          />
        </Pressable>
      </View>
    </View>
  );
}

const KEY_H = 56;
const GAP = 8;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 6,
    gap: GAP,
  },
  digitGrid: {
    flex: 3.1,
    gap: GAP,
  },
  row: {
    flexDirection: 'row',
    gap: GAP,
  },
  digitKey: {
    height: KEY_H,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitText: {
    fontFamily: NUM_FONT,
    fontSize: 24,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  rail: {
    flex: 1,
    gap: GAP,
  },
  railKey: {
    height: KEY_H,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railText: {
    fontFamily: NUM_FONT,
    fontSize: 22,
    fontWeight: '700',
  },
  submitRailKey: {
    height: KEY_H * 2 + GAP,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
