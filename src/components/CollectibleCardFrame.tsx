import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLLECTIBLE_IMAGES } from '@/data/collectibleImages';
import type { CollectibleCard } from '@/data/collectibles';
import type { CollectibleTier } from '@/engine/types';
import { NUM_FONT } from '@/theme/tokens';

interface CollectibleCardFrameProps {
  card: CollectibleCard;
  tier: CollectibleTier;
  width?: number;
  isNewHighlight?: boolean;
}

const TIER_META: Record<
  CollectibleTier,
  { border: string; badgeText: string; label: string; bonus: string; shadowColor: string; shadowOpacity: number; shadowRadius: number; elevation: number }
> = {
  1: {
    border: '#55657A',
    badgeText: '#A8B5C7',
    label: 'PLAIN',
    bonus: '+0.05×',
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  2: {
    border: '#9FB0C4',
    badgeText: '#E2E8F0',
    label: '◆ SILVER',
    bonus: '+0.12×',
    shadowColor: '#9FB0C4',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  3: {
    border: '#F5B942',
    badgeText: '#FDE68A',
    label: '★ GOLD',
    bonus: '+0.25×',
    shadowColor: '#F5B942',
    shadowOpacity: 0.50,
    shadowRadius: 14,
    elevation: 8,
  },
};

/**
 * Museum-grade collectible frame:
 *   - Structural outer border locked at 1dp across all tiers (zero baseline jitter)
 *   - Outward shadow/glow differentiates SILVER and GOLD
 *   - Zero badge occlusion over artwork
 *   - Unified 56dp #141923 footer with #A8B5C7 subtitles (CR 8.46:1)
 */
export function CollectibleCardFrame({
  card,
  tier,
  width = 166,
  isNewHighlight = false,
}: CollectibleCardFrameProps) {
  const st = TIER_META[tier];
  const imgHeight = Math.round(width * (4 / 3));
  const source = COLLECTIBLE_IMAGES[card.id];
  const frameBorder = isNewHighlight ? '#C084FC' : st.border;

  return (
    <View
      style={[
        styles.shadowWrap,
        {
          width,
          shadowColor: isNewHighlight ? '#C084FC' : st.shadowColor,
          shadowOpacity: isNewHighlight ? 0.45 : st.shadowOpacity,
          shadowRadius: isNewHighlight ? 10 : st.shadowRadius,
          elevation: isNewHighlight ? 6 : st.elevation,
        },
      ]}
    >
      <View style={[styles.outerFrame, { borderColor: frameBorder }]}>
        {/* Pure, unoccluded normalized museum plate */}
        <View style={[styles.imgWrap, { height: imgHeight }]}>
          {source ? (
            <Image
              source={source}
              style={styles.img}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.fallbackPlate}>
              <Text style={styles.fallbackText}>{card.title.slice(0, 1)}</Text>
            </View>
          )}
        </View>

        {/* Unified 58dp dark footer — all metadata off the artwork */}
        <View style={styles.footer}>
          <Text style={styles.title} numberOfLines={1}>
            {card.title}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {card.subtitle} · {card.year}
          </Text>
          <View style={styles.rarityRow}>
            <Text style={[styles.rarityLabel, { color: st.badgeText }]}>
              {st.label}
            </Text>
            <Text style={[styles.rarityBonus, { color: st.badgeText }]}>
              {st.bonus}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadowWrap: {
    borderRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  outerFrame: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: '#141923',
  },
  imgWrap: {
    width: '100%',
    backgroundColor: '#0E131B',
    overflow: 'hidden',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  fallbackPlate: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A2230',
  },
  fallbackText: {
    color: '#A8B5C7',
    fontSize: 36,
    fontWeight: '700',
  },
  footer: {
    height: 58,
    backgroundColor: '#141923',
    paddingHorizontal: 9,
    paddingVertical: 7,
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#243142',
  },
  title: {
    color: '#F1F5F9',
    fontSize: 12,
    fontWeight: '700',
  },
  sub: {
    color: '#A8B5C7',
    fontSize: 10,
  },
  rarityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 1,
  },
  rarityLabel: {
    fontFamily: NUM_FONT,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  rarityBonus: {
    fontFamily: NUM_FONT,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
