import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLLECTIBLE_IMAGES } from '@/data/collectibleImages';
import type { CollectibleCard } from '@/data/collectibles';
import type { CollectibleTier } from '@/engine/types';
import { MONO_FONT } from '@/theme/tokens';

interface CollectibleCardFrameProps {
  card: CollectibleCard;
  tier: CollectibleTier;
  width?: number;
}

const TIER_STYLES: Record<CollectibleTier, { border: string; outer: string; badge: string; label: string; bonus: string }> = {
  1: { border: '#475569', outer: '#1E293B', badge: '#94A3B8', label: 'PLAIN', bonus: '+0.05×' },
  2: { border: '#CBD5E1', outer: '#334155', badge: '#F1F5F9', label: 'SILVER', bonus: '+0.12×' },
  3: { border: '#F59E0B', outer: '#451A03', badge: '#FDE68A', label: 'GOLD', bonus: '+0.25×' },
};

export function CollectibleCardFrame({ card, tier, width = 148 }: CollectibleCardFrameProps) {
  const st = TIER_STYLES[tier];
  const imgHeight = Math.round((width - 14) * (4 / 3));
  const source = COLLECTIBLE_IMAGES[card.id];

  return (
    <View
      style={[
        styles.outerFrame,
        {
          width,
          borderColor: st.border,
          backgroundColor: st.outer,
          borderWidth: tier === 3 ? 2.5 : tier === 2 ? 2 : 1.5,
        },
      ]}
    >
      <View style={[styles.imgWrap, { height: imgHeight, borderColor: st.border }]}>
        {source && (
          <Image
            source={source}
            style={styles.img}
            resizeMode="cover"
          />
        )}
        <View style={[styles.tierChip, { backgroundColor: 'rgba(11, 15, 20, 0.86)', borderColor: st.border }]}>
          <Text style={[styles.tierText, { color: st.badge }]}>
            {st.label} · {st.bonus}
          </Text>
        </View>
      </View>

      <View style={styles.caption}>
        <Text style={styles.title} numberOfLines={1}>
          {card.title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {card.subtitle} · {card.year}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerFrame: {
    borderRadius: 12,
    padding: 6,
    gap: 6,
  },
  imgWrap: {
    width: '100%',
    borderRadius: 7,
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: '#0F172A',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  tierChip: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  tierText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  caption: {
    paddingHorizontal: 2,
    paddingBottom: 2,
  },
  title: {
    color: '#F1F5F9',
    fontSize: 12,
    fontWeight: '700',
  },
  sub: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 1,
  },
});
