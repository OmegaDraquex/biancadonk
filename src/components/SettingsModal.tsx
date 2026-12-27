import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import {
  ChevronDown,
  ChevronUp,
  Trash2,
  Volume2,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { soundEngine } from '@/audio/soundEngine';
import { COLLECTIBLES } from '@/data/collectibles';
import { useSettingsStore } from '@/store/settingsStore';
import { NUM_FONT, type ThemeName } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { pressAction } from '@/utils/press';

interface SettingsModalProps {
  visible: boolean;
  onResetAll: () => void;
  onClose: () => void;
}

const THEMES: Array<{ id: ThemeName; label: string }> = [
  { id: 'obsidian', label: 'Obsidian' },
  { id: 'light', label: 'Light Paper' },
  { id: 'monochrome', label: 'Monochrome' },
];

export function SettingsModal({ visible, onResetAll, onClose }: SettingsModalProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [showAttributions, setShowAttributions] = useState(false);
  const [testLabel, setTestLabel] = useState<string | null>(null);
  const appVersion = Constants.expoConfig?.version ?? '2.0.0-alpha.6';
  const buildCode = Constants.expoConfig?.android?.versionCode ?? 6;

  const themeName = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const setSoundEnabled = useSettingsStore((s) => s.setSoundEnabled);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const setHapticsEnabled = useSettingsStore((s) => s.setHapticsEnabled);
  const autoAdvanceIntegers = useSettingsStore((s) => s.autoAdvanceIntegers);
  const setAutoAdvanceIntegers = useSettingsStore((s) => s.setAutoAdvanceIntegers);
  const leftHandedKeypad = useSettingsStore((s) => s.leftHandedKeypad);
  const setLeftHandedKeypad = useSettingsStore((s) => s.setLeftHandedKeypad);

  const handleReset = () => {
    if (Platform.OS === 'web') {
      const ok =
        typeof window !== 'undefined' &&
        window.confirm(
          'Reset All Progress?\n\nClears all skill history, Sparks, Capsules, Collectibles, and active Flow state.'
        );
      if (ok) {
        onResetAll();
        onClose();
      }
      return;
    }
    Alert.alert(
      'Reset All Progress?',
      'Clears all skill history, Sparks, Capsules, Collectibles, and active Flow state.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Everything',
          style: 'destructive',
          onPress: () => {
            onResetAll();
            onClose();
          },
        },
      ]
    );
  };

  const isWeb = Platform.OS === 'web';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.outerBackdrop, { backgroundColor: theme.bg.canvas }]}>
      <View
        style={[
          styles.screen,
          isWeb && styles.desktopShell,
          {
            backgroundColor: theme.bg.canvas,
            paddingTop: Math.max(insets.top, isWeb ? 12 : 8) + 4,
            paddingBottom: Math.max(20, insets.bottom + 8),
          },
        ]}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text.primary }]}>Settings</Text>
          <Pressable
            {...pressAction(onClose)}
            accessibilityRole="button"
            accessibilityLabel="Close Settings"
            style={[
              styles.closeBtn,
              { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle },
            ]}
          >
            <X size={20} color={theme.text.primary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {/* Theme */}
          <View style={[styles.panel, { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle }]}>
            <Text style={[styles.kicker, { color: theme.text.muted }]}>THEME</Text>
            <View style={styles.chipRow}>
              {THEMES.map((opt) => {
                const active = themeName === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    {...pressAction(() => setTheme(opt.id))}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.accent.soft : theme.bg.elevated,
                        borderColor: active ? theme.accent.primary : theme.border.subtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? theme.accent.primary : theme.text.secondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Keypad & Input Preferences */}
          <View style={[styles.panel, { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle }]}>
            <Text style={[styles.kicker, { color: theme.text.muted }]}>KEYPAD</Text>

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.text.primary }]}>
                  Auto-Advance Integers
                </Text>
                <Text style={[styles.rowSub, { color: theme.text.muted }]}>
                  Off by default · tap ✓ Submit to commit every answer
                </Text>
              </View>
              <Switch
                value={autoAdvanceIntegers}
                onValueChange={setAutoAdvanceIntegers}
                trackColor={{ false: theme.bg.elevated, true: theme.accent.soft }}
                thumbColor={autoAdvanceIntegers ? theme.accent.primary : theme.text.muted}
              />
            </View>

            <View
              style={[
                styles.row,
                {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: theme.border.subtle,
                  paddingTop: 12,
                },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.text.primary }]}>
                  Left-Handed Keypad
                </Text>
                <Text style={[styles.rowSub, { color: theme.text.muted }]}>
                  Mirror utility rail (., +/−, ✓) to the left edge
                </Text>
              </View>
              <Switch
                value={leftHandedKeypad}
                onValueChange={setLeftHandedKeypad}
                trackColor={{ false: theme.bg.elevated, true: theme.accent.soft }}
                thumbColor={leftHandedKeypad ? theme.accent.primary : theme.text.muted}
              />
            </View>
          </View>

          {/* Audio & Haptics */}
          <View style={[styles.panel, { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle }]}>
            <Text style={[styles.kicker, { color: theme.text.muted }]}>FEEDBACK</Text>

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.text.primary }]}>Sound Effects</Text>
                <Text style={[styles.rowSub, { color: theme.text.muted }]}>
                  Lo-Fi Rhodes Shepard notes & chimes (uses Media volume)
                </Text>
              </View>
              <Switch
                value={soundEnabled}
                onValueChange={(val) => {
                  setSoundEnabled(val);
                  if (val) {
                    soundEngine.playNote(2, true);
                  }
                }}
                trackColor={{ false: theme.bg.elevated, true: theme.accent.soft }}
                thumbColor={soundEnabled ? theme.accent.primary : theme.text.muted}
              />
            </View>

            <Pressable
              {...pressAction(() => {
                const streamId = soundEngine.playTest();
                setTestLabel(streamId > 0 ? 'Played!' : 'Loading…');
                setTimeout(() => setTestLabel(null), 900);
              })}
              style={({ pressed }) => [
                styles.testSoundBtn,
                {
                  backgroundColor: theme.bg.elevated,
                  borderColor: testLabel === 'Played!' ? theme.accent.primary : theme.border.subtle,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Volume2 size={15} color={testLabel === 'Played!' ? theme.accent.primary : theme.text.secondary} />
              <Text style={[styles.testSoundText, { color: testLabel === 'Played!' ? theme.accent.primary : theme.text.primary }]}>
                {testLabel ?? 'Test Sound'}
              </Text>
            </Pressable>

            {!isWeb && (
              <View
                style={[
                  styles.row,
                  {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: theme.border.subtle,
                    paddingTop: 12,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: theme.text.primary }]}>Haptics</Text>
                  <Text style={[styles.rowSub, { color: theme.text.muted }]}>
                    Tactile keypad & milestone buzz
                  </Text>
                </View>
                <Switch
                  value={hapticsEnabled}
                  onValueChange={setHapticsEnabled}
                  trackColor={{ false: theme.bg.elevated, true: theme.accent.soft }}
                  thumbColor={hapticsEnabled ? theme.accent.primary : theme.text.muted}
                />
              </View>
            )}
          </View>

          {/* Reset */}
          <Pressable
            {...pressAction(handleReset)}
            style={[styles.resetBtn, { borderColor: theme.state.miss, backgroundColor: theme.bg.surface }]}
          >
            <Trash2 size={16} color={theme.state.miss} />
            <Text style={[styles.resetText, { color: theme.state.miss }]}>Reset Progress</Text>
          </Pressable>

          {/* Terms of Use & Image Attributions */}
          <View style={[styles.panel, { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle }]}>
            <Pressable
              {...pressAction(() => setShowAttributions((v) => !v))}
              style={styles.attrHeader}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.text.primary }]}>
                  Terms of Use & Image Attributions
                </Text>
                <Text style={[styles.rowSub, { color: theme.text.muted }]}>
                  100% offline · {COLLECTIBLES.length} Public Domain Wikimedia Commons works
                </Text>
              </View>
              {showAttributions ? (
                <ChevronUp size={18} color={theme.text.muted} />
              ) : (
                <ChevronDown size={18} color={theme.text.muted} />
              )}
            </Pressable>

            {showAttributions && (
              <View style={styles.attrList}>
                <Text style={[styles.termsCopy, { color: theme.text.secondary }]}>
                  BDonk v{appVersion} (build {buildCode}) is an offline mental math trainer. Zero accounts, zero ads, zero tracking, zero real-money purchases. All collectible portraits and paintings are bundled locally as luminance-normalized 360×480 WebP crops from verified pre-1931 US Public Domain or US Government Public Domain sources on Wikimedia Commons.
                </Text>
                {COLLECTIBLES.map((c) => (
                  <View
                    key={c.id}
                    style={[styles.attrRow, { borderTopColor: theme.border.subtle }]}
                  >
                    <Text style={[styles.attrTitle, { color: theme.text.primary }]}>
                      {c.title} ({c.year})
                    </Text>
                    <Text style={[styles.attrMeta, { color: theme.text.muted }]}>
                      {c.subtitle} · {c.license} · File:{c.commonsFile}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <Text style={[styles.foot, { color: theme.text.muted }]}>
            BDonk v{appVersion} (build {buildCode})
          </Text>
        </ScrollView>
      </View>
      </View>
    </Modal>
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
    paddingHorizontal: 16,
  },
  desktopShell: {
    maxWidth: 460,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: 12,
    paddingBottom: 24,
  },
  panel: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  testSoundBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
  },
  testSoundText: {
    fontSize: 13,
    fontWeight: '700',
  },
  resetBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
  },
  resetText: {
    fontSize: 14,
    fontWeight: '700',
  },
  attrHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  attrList: {
    gap: 8,
    marginTop: 4,
  },
  termsCopy: {
    fontSize: 12,
    lineHeight: 18,
  },
  attrRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  attrTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  attrMeta: {
    fontFamily: NUM_FONT,
    fontSize: 10,
    marginTop: 1,
  },
  foot: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
  },
});
