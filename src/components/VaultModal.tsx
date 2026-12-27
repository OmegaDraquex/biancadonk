import React, { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Sparkles, X, Zap } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { soundEngine } from '@/audio/soundEngine';
import { CollectibleCardFrame } from '@/components/CollectibleCardFrame';
import { COLLECTIBLE_IDS, COLLECTIBLE_MAP } from '@/data/collectibles';
import { openCapsuleAtomic, type OpenCapsuleResponse } from '@/db/repositories';
import {
  DUPE_PITY_THRESHOLD,
  computeCapsuleCost,
  formatMultiplierFromBps,
} from '@/engine/economy';
import type { EconomyState, OwnedCollectible } from '@/engine/types';
import { useSettingsStore } from '@/store/settingsStore';
import { MONO_FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface VaultModalProps {
  visible: boolean;
  economy: EconomyState;
  owned: OwnedCollectible[];
  onEconomyChange: (nextEcon: EconomyState, nextOwned: OwnedCollectible[]) => void;
  onRefreshOwned: () => OwnedCollectible[];
  onClose: () => void;
}

/**
 * 3-tap Vault & Capsule overlay: Vault -> Open Capsule -> Close.
 * Zero spin wheel, zero inventory sub-loop, idempotency-guarded against double-tap races.
 */
export function VaultModal({
  visible,
  economy,
  owned,
  onEconomyChange,
  onRefreshOwned,
  onClose,
}: VaultModalProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const inFlightRef = useRef(false);
  const [reveal, setReveal] = useState<NonNullable<OpenCapsuleResponse['roll']> | null>(null);

  const cost = computeCapsuleCost(economy.mPersistBps);
  const canAfford = economy.sparks >= cost;

  const handleOpenCapsule = () => {
    if (inFlightRef.current || !canAfford) return;
    inFlightRef.current = true;
    try {
      const idempKey = `cap_${Date.now()}_${Math.floor(Math.random() * 1e9)}`;
      const res = openCapsuleAtomic(idempKey, COLLECTIBLE_IDS);
      if (res.ok && res.roll) {
        soundEngine.playCapsule(soundEnabled);
        setReveal(res.roll);
        onEconomyChange(res.economy, onRefreshOwned());
      }
    } finally {
      inFlightRef.current = false;
    }
  };

  const revealCard = reveal ? COLLECTIBLE_MAP[reveal.cardId] : null;
  const pityCard = reveal?.pityUpgrade ? COLLECTIBLE_MAP[reveal.pityUpgrade.cardId] : null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        style={[
          styles.screen,
          {
            backgroundColor: theme.bg.canvas,
            paddingTop: insets.top + 8,
            paddingBottom: Math.max(16, insets.bottom + 8),
          },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: theme.text.primary }]}>Vault</Text>
            <Text style={[styles.sub, { color: theme.text.muted }]}>
              {formatMultiplierFromBps(economy.mPersistBps)} persistent · {owned.length} collected
            </Text>
          </View>
          <Pressable
            onPressIn={() => {
              setReveal(null);
              onClose();
            }}
            style={[styles.closeBtn, { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle }]}
          >
            <X size={20} color={theme.text.primary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {/* Capsule Action Card */}
          <View
            style={[
              styles.capsuleBox,
              { backgroundColor: theme.bg.surface, borderColor: canAfford ? '#F59E0B' : theme.border.subtle },
            ]}
          >
            <View style={styles.capTop}>
              <Text style={[styles.sparksText, { color: theme.text.primary }]}>
                ✦ {economy.sparks.toLocaleString()}
              </Text>
              <Text style={[styles.pityBadge, { color: theme.text.secondary }]}>
                Dupe Pity: {economy.dupePityCount}/{DUPE_PITY_THRESHOLD}
              </Text>
            </View>

            {economy.activeBoost && economy.activeBoost.remainingQuestions > 0 && (
              <View style={[styles.boostBanner, { backgroundColor: theme.accent.soft, borderColor: theme.accent.primary }]}>
                <Zap size={14} color={theme.accent.primary} />
                <Text style={[styles.boostText, { color: theme.accent.primary }]}>
                  Active Boost: +{economy.activeBoost.bonus.toFixed(1)}× · {economy.activeBoost.remainingQuestions} Qs left
                </Text>
              </View>
            )}

            <Pressable
              disabled={!canAfford}
              onPressIn={handleOpenCapsule}
              style={({ pressed }) => [
                styles.openBtn,
                {
                  backgroundColor: canAfford ? '#F59E0B' : theme.bg.elevated,
                  opacity: canAfford ? (pressed ? 0.85 : 1) : 0.55,
                },
              ]}
            >
              <Sparkles size={17} color={canAfford ? '#0B0F14' : theme.text.muted} />
              <Text style={[styles.openText, { color: canAfford ? '#0B0F14' : theme.text.muted }]}>
                {canAfford
                  ? `Open Capsule · ${cost.toLocaleString()} ✦`
                  : `Need ${(cost - economy.sparks).toLocaleString()} more ✦`}
              </Text>
            </Pressable>
            <Text style={[styles.oddsHint, { color: theme.text.muted }]}>
              72% Plain (+0.05×) · 22% Silver (+0.12×) · 6% Gold (+0.25×) · Every 5 dupes auto-upgrades!
            </Text>
          </View>

          {/* Reveal Banner */}
          {reveal && revealCard && (
            <View
              style={[
                styles.revealCard,
                { backgroundColor: theme.bg.surface, borderColor: reveal.rolledTier === 3 ? '#F59E0B' : theme.accent.primary },
              ]}
            >
              <Text style={[styles.revealKicker, { color: reveal.rolledTier === 3 ? '#FBBF24' : theme.accent.primary }]}>
                {reveal.isNew
                  ? 'NEW DISCOVERY!'
                  : reveal.isTierUpgrade
                    ? 'TIER UPGRADED!'
                    : 'DUPLICATE → AUTO BOOST'}
              </Text>
              <CollectibleCardFrame card={revealCard} tier={reveal.rolledTier} width={176} />
              {reveal.boostGranted && (
                <Text style={[styles.boostNote, { color: theme.accent.primary }]}>
                  +{reveal.boostGranted.bonus.toFixed(1)}× for {reveal.boostGranted.remainingQuestions} Qs (auto-stacked)
                </Text>
              )}
              {reveal.pityUpgrade && pityCard && (
                <Text style={[styles.pityNote, { color: '#FBBF24' }]}>
                  ★ 5-Dupe Pity upgraded {pityCard.title} to {reveal.pityUpgrade.toTier === 3 ? 'GOLD' : 'SILVER'}!
                </Text>
              )}
            </View>
          )}

          {/* Owned Collection Grid */}
          <Text style={[styles.gridLabel, { color: theme.text.muted }]}>
            YOUR COLLECTION
          </Text>
          {owned.length === 0 ? (
            <Text style={[styles.emptyText, { color: theme.text.secondary }]}>
              Keep solving to earn Sparks and crack your first Wikimedia Public Domain masterpiece or scientist portrait.
            </Text>
          ) : (
            <View style={styles.grid}>
              {owned.map((item) => {
                const card = COLLECTIBLE_MAP[item.cardId];
                if (!card) return null;
                return (
                  <CollectibleCardFrame
                    key={item.cardId}
                    card={card}
                    tier={item.highestTier}
                    width={166}
                  />
                );
              })}
            </View>
          )}
        </ScrollView>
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
  sub: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    marginTop: 2,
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
    gap: 14,
    paddingBottom: 24,
  },
  capsuleBox: {
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  capTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sparksText: {
    fontFamily: MONO_FONT,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pityBadge: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '600',
  },
  boostBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  boostText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: '700',
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 14,
  },
  openText: {
    fontSize: 15,
    fontWeight: '800',
  },
  oddsHint: {
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 14,
  },
  revealCard: {
    borderWidth: 2,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  revealKicker: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  boostNote: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: '700',
  },
  pityNote: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  gridLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 4,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
});
