import React, { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Info, Sparkles, X, Zap } from 'lucide-react-native';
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
import { NUM_FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { pressAction } from '@/utils/press';

interface VaultModalProps {
  visible: boolean;
  economy: EconomyState;
  owned: OwnedCollectible[];
  onEconomyChange: (nextEcon: EconomyState, nextOwned: OwnedCollectible[]) => void;
  onRefreshOwned: () => OwnedCollectible[];
  onClose: () => void;
}

const SILHOUETTE_SLOTS = ['slot_1', 'slot_2', 'slot_3', 'slot_4'] as const;

/**
 * Virtualized museum Vault overlay:
 *   - Kills persistent inline duplicate hero card (uses transient reveal modal on pull)
 *   - Responsive 2-column FlatList: 16dp outer padding, 12dp center gutter
 *   - Violet capsule-ready CTA (decoupled from Gold rarity!)
 *   - 5-pip dupe auto-upgrade meter + visible 1-line rule + tappable ⓘ Odds popover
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
  const { width: windowWidth } = useWindowDimensions();
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const inFlightRef = useRef(false);
  const [reveal, setReveal] = useState<NonNullable<OpenCapsuleResponse['roll']> | null>(null);
  const [lastNewCardId, setLastNewCardId] = useState<string | null>(null);
  const [showOdds, setShowOdds] = useState(false);

  const isWeb = Platform.OS === 'web';
  const effectiveWidth = isWeb ? Math.min(windowWidth, 460) : windowWidth;

  const cardWidth = useMemo(() => {
    const usable = Math.max(240, effectiveWidth - 32 - 12);
    return Math.floor(usable / 2);
  }, [effectiveWidth]);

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
        if (res.roll.isNew || res.roll.isTierUpgrade) {
          setLastNewCardId(res.roll.cardId);
        }
        onEconomyChange(res.economy, onRefreshOwned());
      }
    } finally {
      inFlightRef.current = false;
    }
  };

  const revealCard = reveal ? COLLECTIBLE_MAP[reveal.cardId] : null;
  const pityCard = reveal?.pityUpgrade ? COLLECTIBLE_MAP[reveal.pityUpgrade.cardId] : null;

  const headerComponent = (
    <View style={styles.listHeader}>
      {/* Capsule Action Card */}
      <View
        style={[
          styles.capsuleBox,
          {
            backgroundColor: theme.bg.surface,
            borderColor: canAfford ? theme.violet.border : theme.border.subtle,
          },
        ]}
      >
        <View style={styles.capTop}>
          <Text style={[styles.sparksText, { color: theme.text.primary }]}>
            ✦ {economy.sparks.toLocaleString('en-US')}/{cost.toLocaleString('en-US')}
          </Text>
          <View style={styles.pityWrap}>
            <Text style={[styles.pityText, { color: theme.text.secondary }]}>
              {economy.dupePityCount}/{DUPE_PITY_THRESHOLD} dupes
            </Text>
            <View style={styles.pipRow}>
              {Array.from({ length: DUPE_PITY_THRESHOLD }, (_, i) => {
                const filled = i < economy.dupePityCount;
                return (
                  <View
                    key={i}
                    style={[
                      styles.pip,
                      {
                        backgroundColor: filled ? theme.violet.border : theme.bg.elevated,
                        borderColor: filled ? theme.violet.border : theme.border.strong,
                      },
                    ]}
                  />
                );
              })}
            </View>
          </View>
        </View>

        {economy.activeBoost && economy.activeBoost.remainingQuestions > 0 && (
          <View
            style={[
              styles.boostBanner,
              { backgroundColor: theme.accent.soft, borderColor: theme.accent.primary },
            ]}
          >
            <Zap size={14} color={theme.accent.primary} />
            <Text style={[styles.boostText, { color: theme.accent.primary }]}>
              Active Boost: +{economy.activeBoost.bonus.toFixed(1)}× · {economy.activeBoost.remainingQuestions} Qs left
            </Text>
          </View>
        )}

        <Pressable
          disabled={!canAfford}
          {...pressAction(handleOpenCapsule)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.openBtn,
            {
              backgroundColor: canAfford ? theme.violet.ctaBg : theme.disabled.btnBg,
              opacity: canAfford && pressed ? 0.86 : 1,
            },
          ]}
        >
          <Sparkles
            size={17}
            color={canAfford ? theme.violet.ctaText : theme.disabled.btnText}
          />
          <Text
            style={[
              styles.openText,
              { color: canAfford ? theme.violet.ctaText : theme.disabled.btnText },
            ]}
          >
            {canAfford
              ? `Open Capsule · ${cost.toLocaleString('en-US')} ✦`
              : `Need ${(cost - economy.sparks).toLocaleString('en-US')} more ✦`}
          </Text>
        </Pressable>

        {/* Visible 1-line auto-upgrade rule + tappable ⓘ Odds */}
        <View style={styles.oddsBar}>
          <Text style={[styles.ruleText, { color: theme.text.muted }]}>
            {'5\u00A0dupes auto-upgrade: Plain\u00A0→\u00A0Silver\u00A0→\u00A0Gold'}
          </Text>
          <Pressable
            {...pressAction(() => setShowOdds((v) => !v))}
            style={styles.oddsBtn}
            accessibilityRole="button"
            accessibilityLabel="Capsule odds"
          >
            <Info size={14} color={theme.text.secondary} />
            <Text style={[styles.oddsBtnText, { color: theme.text.secondary }]}>Odds</Text>
          </Pressable>
        </View>

        {showOdds && (
          <View
            style={[
              styles.oddsDetail,
              { backgroundColor: theme.bg.elevated, borderColor: theme.border.subtle },
            ]}
          >
            <Text style={[styles.oddsDetailText, { color: theme.text.secondary }]}>
              72% Plain (+0.05×) · 22% Silver (+0.12×) · 6% Gold (+0.25×)
            </Text>
            <Text style={[styles.oddsDetailSub, { color: theme.text.muted }]}>
              Duplicate pulls auto-stack a temporary question-count Spark boost (up to +2.0×, max 30 Qs).
            </Text>
          </View>
        )}
      </View>

      <Text style={[styles.gridLabel, { color: theme.text.muted }]}>
        YOUR COLLECTION ({owned.length}/{COLLECTIBLE_IDS.length})
      </Text>
    </View>
  );

  const emptyComponent = (
    <View style={styles.silhouetteGrid}>
      {SILHOUETTE_SLOTS.map((slot) => (
        <View
          key={slot}
          style={[
            styles.silhouetteCard,
            {
              width: cardWidth,
              borderColor: theme.border.strong,
              backgroundColor: theme.bg.surface,
            },
          ]}
        >
          <View
            style={[
              styles.silhouetteArt,
              {
                height: Math.round(cardWidth * (4 / 3)),
                backgroundColor: theme.isDark ? '#0E131B' : theme.bg.elevated,
              },
            ]}
          >
            <Text style={[styles.silhouetteGlyph, { color: theme.text.muted }]}>?</Text>
          </View>
          <View
            style={[
              styles.silhouetteFooter,
              { backgroundColor: theme.bg.surface, borderTopColor: theme.border.subtle },
            ]}
          >
            <Text style={[styles.silhouetteTitle, { color: theme.text.secondary }]}>
              Locked Relic
            </Text>
            <Text style={[styles.silhouetteSub, { color: theme.text.muted }]}>
              Open a capsule to reveal
            </Text>
          </View>
        </View>
      ))}
    </View>
  );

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
          },
        ]}
      >
        {/* Sticky Header with 48dp Close target */}
        <View style={[styles.header, { borderBottomColor: theme.border.subtle }]}>
          <View>
            <Text style={[styles.title, { color: theme.text.primary }]}>Vault</Text>
            <Text style={[styles.sub, { color: theme.text.muted }]}>
              {formatMultiplierFromBps(economy.mPersistBps)} persistent · {owned.length} collected
            </Text>
          </View>
          <Pressable
            {...pressAction(() => {
              setReveal(null);
              onClose();
            })}
            accessibilityRole="button"
            accessibilityLabel="Close Vault"
            style={[
              styles.closeBtn,
              { backgroundColor: theme.bg.surface, borderColor: theme.border.subtle },
            ]}
          >
            <X size={20} color={theme.text.primary} />
          </Pressable>
        </View>

        <FlatList
          data={owned}
          keyExtractor={(item) => item.cardId}
          numColumns={2}
          initialNumToRender={8}
          windowSize={5}
          removeClippedSubviews
          ListHeaderComponent={headerComponent}
          ListEmptyComponent={emptyComponent}
          showsVerticalScrollIndicator={false}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(24, insets.bottom + 16) },
          ]}
          renderItem={({ item }) => {
            const card = COLLECTIBLE_MAP[item.cardId];
            if (!card) return null;
            return (
              <CollectibleCardFrame
                card={card}
                tier={item.highestTier}
                width={cardWidth}
                isNewHighlight={item.cardId === lastNewCardId}
              />
            );
          }}
        />

        {/* Transient Dismissible Reveal Overlay (keeps Vault grid unobstructed) */}
        <Modal
          visible={reveal !== null && revealCard !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setReveal(null)}
        >
          <View style={styles.revealBackdrop}>
            <View
              style={[
                styles.revealModal,
                {
                  backgroundColor: theme.bg.surface,
                  borderColor:
                    reveal?.rolledTier === 3 ? theme.rarity.gold : theme.violet.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.revealKicker,
                  {
                    color:
                      reveal?.rolledTier === 3 ? '#FDE68A' : theme.violet.text,
                  },
                ]}
              >
                {reveal?.isNew
                  ? 'NEW DISCOVERY!'
                  : reveal?.isTierUpgrade
                    ? 'TIER UPGRADED!'
                    : 'DUPLICATE · AUTO BOOST'}
              </Text>

              {reveal && revealCard && (
                <CollectibleCardFrame
                  card={revealCard}
                  tier={reveal.rolledTier}
                  width={Math.min(220, windowWidth - 96)}
                />
              )}

              {reveal?.boostGranted && (
                <Text style={[styles.boostNote, { color: theme.accent.primary }]}>
                  +{reveal.boostGranted.bonus.toFixed(1)}× for {reveal.boostGranted.remainingQuestions} Qs (auto-stacked)
                </Text>
              )}

              {reveal?.pityUpgrade && pityCard && (
                <Text style={[styles.pityNote, { color: '#FDE68A' }]}>
                  ★ 5-Dupe Upgrade: {pityCard.title} → {reveal.pityUpgrade.toTier === 3 ? 'GOLD' : 'SILVER'}!
                </Text>
              )}

              <Pressable
                {...pressAction(() => setReveal(null))}
                style={({ pressed }) => [
                  styles.collectBtn,
                  {
                    backgroundColor: theme.violet.ctaBg,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.collectText, { color: theme.violet.ctaText }]}>
                  Collect
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>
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
  },
  desktopShell: {
    maxWidth: 460,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  sub: {
    fontFamily: NUM_FONT,
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  listHeader: {
    gap: 12,
    marginBottom: 12,
  },
  capsuleBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  capTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sparksText: {
    fontFamily: NUM_FONT,
    fontSize: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pityWrap: {
    alignItems: 'flex-end',
    gap: 4,
  },
  pityText: {
    fontFamily: NUM_FONT,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  pipRow: {
    flexDirection: 'row',
    gap: 4,
  },
  pip: {
    width: 10,
    height: 6,
    borderRadius: 3,
    borderWidth: 1,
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
    fontFamily: NUM_FONT,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  openBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
  },
  openText: {
    fontSize: 15,
    fontWeight: '800',
  },
  oddsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  ruleText: {
    flex: 1,
    fontSize: 10.5,
    lineHeight: 14,
  },
  oddsBtn: {
    minHeight: 40,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  oddsBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  oddsDetail: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  oddsDetailText: {
    fontFamily: NUM_FONT,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  oddsDetailSub: {
    fontSize: 11,
    lineHeight: 15,
  },
  gridLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: 2,
  },
  gridRow: {
    gap: 12,
    marginBottom: 12,
  },
  silhouetteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  silhouetteCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    overflow: 'hidden',
  },
  silhouetteArt: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  silhouetteGlyph: {
    fontSize: 38,
    fontWeight: '700',
  },
  silhouetteFooter: {
    height: 54,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  silhouetteTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  silhouetteSub: {
    fontSize: 10,
    marginTop: 2,
  },
  revealBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 12, 0.80)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  revealModal: {
    width: '100%',
    maxWidth: 340,
    borderWidth: 2,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  revealKicker: {
    fontFamily: NUM_FONT,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  boostNote: {
    fontFamily: NUM_FONT,
    fontSize: 12,
    fontWeight: '700',
  },
  pityNote: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  collectBtn: {
    width: '100%',
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  collectText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
