import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, Delete } from 'lucide-react-native';
import type { KeyEvent } from '@/engine/keypadLogic';
import type { InputMode } from '@/engine/types';
import { useSettingsStore } from '@/store/settingsStore';
import { MONO_FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface NumericKeypadProps {
  inputMode: InputMode;
  allowDecimal: boolean;
  allowNegative: boolean;
  onKeyPress: (event: KeyEvent) => void;
  disabled?: boolean;
}

/**
 * Audit-patched zero-shift fixed 4×4 Calculator Keypad:
 *   Col 1-3: 7-8-9 / 4-5-6 / 1-2-3 / C-0-⌫
 *   Col 4 utility rail: . / +/− / 2-row Submit (muted at 25% opacity on auto-advance integers)
 * Eliminates layout shift across consecutive questions (32.5–45.5% -> 0.0%).
 */
export function NumericKeypad({
  inputMode,
  allowDecimal,
  allowNegative,
  onKeyPress,
  disabled = false,
}: NumericKeypadProps) {
  const theme = useTheme();
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);

  const fire = (event: KeyEvent) => {
    if (disabled) return;
    if (hapticsEnabled) {
      Haptics.impactAsync(
        event.type === 'submit'
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Light
      ).catch(() => {});
    }
    onKeyPress(event);
  };

  const isSubmitMode = inputMode === 'submit';

  const digitKey = (label: string, onPress: () => void, isUtil = false) => (
    <Pressable
      key={label}
      onPressIn={onPress}
      style={({ pressed }) => [
        styles.digitKey,
        {
          backgroundColor: pressed ? theme.bg.elevated : theme.bg.surface,
          borderColor: theme.border.subtle,
        },
      ]}
    >
      <Text
        style={[
          isUtil ? styles.utilText : styles.digitText,
          { color: isUtil ? theme.text.secondary : theme.text.primary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.bg.canvas }]}>
      {/* Main 3×4 Calculator Digits */}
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
          {digitKey('C', () => fire({ type: 'clear' }), true)}
          {digitKey('0', () => fire({ type: 'digit', value: '0' }))}
          <Pressable
            onPressIn={() => fire({ type: 'backspace' })}
            onLongPress={() => fire({ type: 'clear' })}
            style={({ pressed }) => [
              styles.digitKey,
              {
                backgroundColor: pressed ? theme.bg.elevated : theme.bg.surface,
                borderColor: theme.border.subtle,
              },
            ]}
          >
            <Delete size={21} color={theme.text.secondary} />
          </Pressable>
        </View>
      </View>

      {/* Fixed Col 4 Utility Rail (always present -> zero layout shift!) */}
      <View style={styles.rail}>
        <Pressable
          disabled={!allowDecimal}
          onPressIn={() => fire({ type: 'dot' })}
          style={({ pressed }) => [
            styles.railKey,
            {
              backgroundColor: pressed ? theme.bg.elevated : theme.bg.surface,
              borderColor: theme.border.subtle,
              opacity: allowDecimal ? 1 : 0.25,
            },
          ]}
        >
          <Text style={[styles.railText, { color: theme.text.primary }]}>.</Text>
        </Pressable>

        <Pressable
          disabled={!allowNegative}
          onPressIn={() => fire({ type: 'negate' })}
          style={({ pressed }) => [
            styles.railKey,
            {
              backgroundColor: pressed ? theme.bg.elevated : theme.bg.surface,
              borderColor: theme.border.subtle,
              opacity: allowNegative ? 1 : 0.25,
            },
          ]}
        >
          <Text style={[styles.railText, { color: theme.text.primary, fontSize: 16 }]}>+/−</Text>
        </Pressable>

        <Pressable
          disabled={!isSubmitMode}
          onPressIn={() => fire({ type: 'submit' })}
          style={({ pressed }) => [
            styles.submitRailKey,
            {
              backgroundColor: isSubmitMode ? theme.accent.primary : theme.bg.surface,
              borderColor: isSubmitMode ? theme.accent.primary : theme.border.subtle,
              opacity: isSubmitMode ? (pressed ? 0.85 : 1) : 0.25,
            },
          ]}
        >
          <Check
            size={24}
            color={isSubmitMode ? theme.text.inverse : theme.text.muted}
            strokeWidth={2.8}
          />
        </Pressable>
      </View>
    </View>
  );
}

const KEY_H = 60;
const GAP = 8;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 8,
    gap: GAP,
  },
  digitGrid: {
    flex: 4,
    gap: GAP,
  },
  row: {
    flexDirection: 'row',
    gap: GAP,
  },
  digitKey: {
    flex: 1,
    height: KEY_H,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitText: {
    fontFamily: MONO_FONT,
    fontSize: 25,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  utilText: {
    fontFamily: MONO_FONT,
    fontSize: 18,
    fontWeight: '700',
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
    fontFamily: MONO_FONT,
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
