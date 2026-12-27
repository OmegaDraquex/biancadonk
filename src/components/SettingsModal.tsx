import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
  Cloud,
  CloudDownload,
  CloudUpload,
  LogOut,
  Trash2,
  Volume2,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { soundEngine } from '@/audio/soundEngine';
import { fetchCloudSave, uploadCloudSave } from '@/cloud/driveSync';
import {
  getStoredGoogleSession,
  signInWithGoogle,
  signOutGoogle,
  type GoogleSessionInfo,
} from '@/cloud/googleAuth';
import type { CloudSaveSnapshot, CloudSaveSummary } from '@/cloud/snapshot';
import { COLLECTIBLES } from '@/data/collectibles';
import {
  getCloudSyncMeta,
  getLocalSaveSummary,
  restoreCloudSnapshotAtomic,
} from '@/db/repositories';
import { formatMultiplierFromBps } from '@/engine/economy';
import { useSettingsStore } from '@/store/settingsStore';
import { MONO_FONT, type ThemeName } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface SettingsModalProps {
  visible: boolean;
  onResetAll: () => void;
  onProgressRestored: () => void;
  onClose: () => void;
}

const THEMES: Array<{ id: ThemeName; label: string }> = [
  { id: 'obsidian', label: 'Obsidian' },
  { id: 'light', label: 'Light Paper' },
  { id: 'monochrome', label: 'Monochrome' },
];

export function SettingsModal({ visible, onResetAll, onProgressRestored, onClose }: SettingsModalProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [showAttributions, setShowAttributions] = useState(false);
  const [testLabel, setTestLabel] = useState<string | null>(null);
  const appVersion = Constants.expoConfig?.version ?? '2.0.0-alpha.5';
  const buildCode = Constants.expoConfig?.android?.versionCode ?? 5;

  const [session, setSession] = useState<GoogleSessionInfo | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudMsg, setCloudMsg] = useState<string | null>(null);
  const [conflict, setConflict] = useState<{
    local: CloudSaveSummary;
    remote: CloudSaveSnapshot;
  } | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setCloudMsg(null);
    void getStoredGoogleSession().then((s) => {
      if (!cancelled) setSession(s);
    });
    const meta = getCloudSyncMeta();
    setLastSyncedAt(meta.lastSyncedAt);
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const formatDateShort = (ts: number | null): string => {
    if (!ts) return 'Never';
    try {
      return new Date(ts).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return 'Recently';
    }
  };

  const handleGoogleSignIn = async () => {
    if (cloudBusy) return;
    setCloudBusy(true);
    setCloudMsg(null);
    try {
      const s = await signInWithGoogle();
      setSession(s);
      const existing = await fetchCloudSave();
      if (existing) {
        setConflict({ local: getLocalSaveSummary(), remote: existing.snapshot });
      } else {
        const up = await uploadCloudSave(appVersion);
        setLastSyncedAt(up.savedAt);
        setCloudMsg('Signed in & backed up!');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (msg !== 'Sign-in cancelled') {
        setCloudMsg(msg);
      }
    } finally {
      setCloudBusy(false);
    }
  };

  const handleBackupNow = async () => {
    if (cloudBusy) return;
    setCloudBusy(true);
    setCloudMsg(null);
    try {
      const up = await uploadCloudSave(appVersion);
      setLastSyncedAt(up.savedAt);
      setCloudMsg('Backed up to Google Drive');
      const s = await getStoredGoogleSession();
      setSession(s);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Backup failed';
      setCloudMsg(msg);
      const s = await getStoredGoogleSession();
      setSession(s);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleRestoreCheck = async () => {
    if (cloudBusy) return;
    setCloudBusy(true);
    setCloudMsg(null);
    try {
      const existing = await fetchCloudSave();
      if (!existing) {
        Alert.alert('No Cloud Backup', 'No saved progress was found in your Google Drive yet.');
        return;
      }
      setConflict({ local: getLocalSaveSummary(), remote: existing.snapshot });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Restore check failed';
      setCloudMsg(msg);
      const s = await getStoredGoogleSession();
      setSession(s);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleConfirmRestore = () => {
    if (!conflict) return;
    restoreCloudSnapshotAtomic(conflict.remote);
    setLastSyncedAt(conflict.remote.savedAt);
    setConflict(null);
    setCloudMsg('Cloud save restored!');
    onProgressRestored();
  };

  const handleKeepLocal = async () => {
    setConflict(null);
    setCloudMsg('Keeping this phone’s progress');
  };

  const handleSignOut = async () => {
    if (cloudBusy) return;
    setCloudBusy(true);
    setCloudMsg(null);
    try {
      await signOutGoogle();
      setSession(null);
      setCloudMsg('Signed out (local progress kept)');
    } finally {
      setCloudBusy(false);
    }
  };

  const themeName = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const setSoundEnabled = useSettingsStore((s) => s.setSoundEnabled);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const setHapticsEnabled = useSettingsStore((s) => s.setHapticsEnabled);

  const handleReset = () => {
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

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        style={[
          styles.screen,
          {
            backgroundColor: theme.bg.canvas,
            paddingTop: insets.top + 8,
            paddingBottom: Math.max(20, insets.bottom + 8),
          },
        ]}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text.primary }]}>Settings</Text>
          <Pressable
            onPressIn={onClose}
            style={[styles.closeBtn, { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle }]}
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
                    onPressIn={() => setTheme(opt.id)}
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
              onPressIn={() => {
                const streamId = soundEngine.playTest();
                setTestLabel(streamId > 0 ? 'Played!' : 'Loading…');
                setTimeout(() => setTestLabel(null), 900);
              }}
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

            <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border.subtle, paddingTop: 12 }]}>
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
          </View>

          {/* Cloud Save (Google Drive appDataFolder) */}
          <View style={[styles.panel, { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle }]}>
            <Text style={[styles.kicker, { color: theme.text.muted }]}>CLOUD SAVE</Text>

            {!session ? (
              <>
                <View style={styles.row}>
                  <Cloud size={18} color={theme.accent.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.text.primary }]}>Google Drive Backup</Text>
                    <Text style={[styles.rowSub, { color: theme.text.muted }]}>
                      Private hidden app folder · auto-backs up in background
                    </Text>
                  </View>
                </View>
                <Pressable
                  disabled={cloudBusy}
                  onPressIn={() => void handleGoogleSignIn()}
                  style={({ pressed }) => [
                    styles.cloudPrimaryBtn,
                    {
                      backgroundColor: theme.accent.primary,
                      opacity: cloudBusy ? 0.6 : pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  {cloudBusy ? (
                    <ActivityIndicator size="small" color={theme.text.inverse} />
                  ) : (
                    <>
                      <Cloud size={15} color={theme.text.inverse} />
                      <Text style={[styles.cloudPrimaryText, { color: theme.text.inverse }]}>
                        Sign in with Google
                      </Text>
                    </>
                  )}
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.row}>
                  <Cloud size={18} color={session.needsReconnect ? '#F59E0B' : theme.accent.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.text.primary }]} numberOfLines={1}>
                      {session.email}
                    </Text>
                    <Text
                      style={[
                        styles.rowSub,
                        { color: session.needsReconnect ? '#FBBF24' : theme.text.muted },
                      ]}
                    >
                      {session.needsReconnect
                        ? 'Session expired — tap Reconnect'
                        : `Last backed up: ${formatDateShort(lastSyncedAt)}`}
                    </Text>
                  </View>
                </View>

                {session.needsReconnect ? (
                  <Pressable
                    disabled={cloudBusy}
                    onPressIn={() => void handleGoogleSignIn()}
                    style={({ pressed }) => [
                      styles.cloudPrimaryBtn,
                      {
                        backgroundColor: '#F59E0B',
                        opacity: cloudBusy ? 0.6 : pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    {cloudBusy ? (
                      <ActivityIndicator size="small" color="#0B0F14" />
                    ) : (
                      <Text style={[styles.cloudPrimaryText, { color: '#0B0F14' }]}>
                        Reconnect Google
                      </Text>
                    )}
                  </Pressable>
                ) : (
                  <View style={styles.cloudBtnRow}>
                    <Pressable
                      disabled={cloudBusy}
                      onPressIn={() => void handleBackupNow()}
                      style={({ pressed }) => [
                        styles.cloudActionBtn,
                        {
                          backgroundColor: theme.bg.elevated,
                          borderColor: theme.border.subtle,
                          opacity: cloudBusy ? 0.55 : pressed ? 0.78 : 1,
                        },
                      ]}
                    >
                      <CloudUpload size={14} color={theme.accent.primary} />
                      <Text style={[styles.cloudActionText, { color: theme.text.primary }]}>Back Up</Text>
                    </Pressable>
                    <Pressable
                      disabled={cloudBusy}
                      onPressIn={() => void handleRestoreCheck()}
                      style={({ pressed }) => [
                        styles.cloudActionBtn,
                        {
                          backgroundColor: theme.bg.elevated,
                          borderColor: theme.border.subtle,
                          opacity: cloudBusy ? 0.55 : pressed ? 0.78 : 1,
                        },
                      ]}
                    >
                      <CloudDownload size={14} color={theme.text.secondary} />
                      <Text style={[styles.cloudActionText, { color: theme.text.primary }]}>Restore</Text>
                    </Pressable>
                    <Pressable
                      disabled={cloudBusy}
                      onPressIn={() => void handleSignOut()}
                      style={({ pressed }) => [
                        styles.cloudIconBtn,
                        {
                          backgroundColor: theme.bg.elevated,
                          borderColor: theme.border.subtle,
                          opacity: cloudBusy ? 0.55 : pressed ? 0.78 : 1,
                        },
                      ]}
                    >
                      <LogOut size={14} color={theme.text.muted} />
                    </Pressable>
                  </View>
                )}

                {cloudBusy && (
                  <View style={styles.cloudBusyRow}>
                    <ActivityIndicator size="small" color={theme.accent.primary} />
                    <Text style={[styles.rowSub, { color: theme.text.muted, marginTop: 0 }]}>
                      Syncing with Google Drive…
                    </Text>
                  </View>
                )}
              </>
            )}

            {cloudMsg && (
              <Text style={[styles.cloudStatusText, { color: theme.text.secondary }]}>
                {cloudMsg}
              </Text>
            )}
          </View>

          {/* Reset */}
          <Pressable
            onPressIn={handleReset}
            style={[styles.resetBtn, { borderColor: theme.state.miss, backgroundColor: theme.bg.surface }]}
          >
            <Trash2 size={16} color={theme.state.miss} />
            <Text style={[styles.resetText, { color: theme.state.miss }]}>Reset Progress</Text>
          </Pressable>

          {/* Terms of Use & Image Attributions */}
          <View style={[styles.panel, { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle }]}>
            <Pressable
              onPressIn={() => setShowAttributions((v) => !v)}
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
                  Biancadonk v{appVersion} (build {buildCode}) is a personal, offline mental math trainer. Zero accounts, zero ads, zero tracking, zero real-money purchases. All collectible portraits and paintings are bundled locally as 360×480 WebP crops from verified pre-1931 US Public Domain or US Government Public Domain sources on Wikimedia Commons.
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
            Biancadonk v{appVersion} (build {buildCode})
          </Text>
        </ScrollView>

        {/* Side-by-side Local vs. Cloud Save Comparison Modal */}
        <Modal
          visible={conflict !== null}
          transparent
          animationType="fade"
          onRequestClose={() => void handleKeepLocal()}
        >
          <View style={styles.conflictBackdrop}>
            <View
              style={[
                styles.conflictCard,
                { backgroundColor: theme.bg.surface, borderColor: theme.border.strong },
              ]}
            >
              <Text style={[styles.conflictTitle, { color: theme.text.primary }]}>
                Compare Saves
              </Text>
              <Text style={[styles.rowSub, { color: theme.text.muted }]}>
                Choose which progress to keep on this phone.
              </Text>

              {conflict && (
                <View style={styles.compareGrid}>
                  <View style={[styles.compareCol, { backgroundColor: theme.bg.elevated, borderColor: theme.border.subtle }]}>
                    <Text style={[styles.compareHeader, { color: theme.text.secondary }]}>THIS PHONE</Text>
                    <Text style={[styles.compareStat, { color: theme.text.primary }]}>
                      ✦ {conflict.local.sparks.toLocaleString()}
                    </Text>
                    <Text style={[styles.compareMeta, { color: theme.text.muted }]}>
                      {conflict.local.collectiblesOwned} cards ({formatMultiplierFromBps(conflict.local.mPersistBps)})
                    </Text>
                    <Text style={[styles.compareMeta, { color: theme.text.muted }]}>
                      {conflict.local.totalAttempts.toLocaleString()} solves
                    </Text>
                  </View>

                  <View style={[styles.compareCol, { backgroundColor: theme.bg.elevated, borderColor: theme.accent.primary }]}>
                    <Text style={[styles.compareHeader, { color: theme.accent.primary }]}>GOOGLE CLOUD</Text>
                    <Text style={[styles.compareStat, { color: theme.text.primary }]}>
                      ✦ {conflict.remote.summary.sparks.toLocaleString()}
                    </Text>
                    <Text style={[styles.compareMeta, { color: theme.text.muted }]}>
                      {conflict.remote.summary.collectiblesOwned} cards ({formatMultiplierFromBps(conflict.remote.summary.mPersistBps)})
                    </Text>
                    <Text style={[styles.compareMeta, { color: theme.text.muted }]}>
                      {conflict.remote.summary.totalAttempts.toLocaleString()} solves
                    </Text>
                    <Text style={[styles.compareMeta, { color: theme.text.muted }]}>
                      {formatDateShort(conflict.remote.savedAt)}
                    </Text>
                  </View>
                </View>
              )}

              <Pressable
                onPressIn={handleConfirmRestore}
                style={({ pressed }) => [
                  styles.cloudPrimaryBtn,
                  { backgroundColor: theme.accent.primary, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Text style={[styles.cloudPrimaryText, { color: theme.text.inverse }]}>
                  Restore from Cloud
                </Text>
              </Pressable>
              <Pressable
                onPressIn={() => void handleKeepLocal()}
                style={({ pressed }) => [
                  styles.conflictSecondaryBtn,
                  { borderColor: theme.border.subtle, opacity: pressed ? 0.78 : 1 },
                ]}
              >
                <Text style={[styles.cloudActionText, { color: theme.text.secondary }]}>
                  Keep This Phone
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  closeBtn: {
    width: 40,
    height: 40,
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
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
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
  },
  testSoundBtn: {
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
    fontFamily: MONO_FONT,
    fontSize: 10,
    marginTop: 1,
  },
  foot: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
  },
  cloudPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 10,
    paddingVertical: 11,
  },
  cloudPrimaryText: {
    fontSize: 13,
    fontWeight: '800',
  },
  cloudBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cloudActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
  },
  cloudIconBtn: {
    width: 40,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cloudActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cloudBusyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cloudStatusText: {
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  conflictBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  conflictCard: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  conflictTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  compareGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  compareCol: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  compareHeader: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 2,
  },
  compareStat: {
    fontFamily: MONO_FONT,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  compareMeta: {
    fontSize: 11,
  },
  conflictSecondaryBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
