import { Platform } from 'react-native';

export type ThemeName = 'obsidian' | 'light' | 'monochrome';

export interface ThemeTokens {
  name: ThemeName;
  isDark: boolean;
  bg: {
    canvas: string;
    surface: string;
    elevated: string;
    overlay: string;
  };
  border: {
    subtle: string;
    strong: string;
  };
  text: {
    primary: string;
    secondary: string;
    muted: string;
    inverse: string;
  };
  accent: {
    primary: string;
    soft: string;
  };
  violet: {
    border: string;
    fill: string;
    text: string;
    subMult: string;
    ctaBg: string;
    ctaText: string;
  };
  showHowAccent: string;
  disabled: {
    btnBg: string;
    btnText: string;
    keyBg: string;
    keyBorder: string;
    keyText: string;
  };
  rarity: {
    plain: string;
    silver: string;
    gold: string;
    footerBg: string;
    subText: string;
  };
  state: {
    automatic: string;
    fluent: string;
    developing: string;
    miss: string;
    unseen: string;
  };
}

export const THEMES: Record<ThemeName, ThemeTokens> = {
  obsidian: {
    name: 'obsidian',
    isDark: true,
    bg: {
      canvas: '#0B0F14',
      surface: '#131A23',
      elevated: '#1C2633',
      overlay: 'rgba(11, 15, 20, 0.92)',
    },
    border: {
      subtle: '#243142',
      strong: '#33455C',
    },
    text: {
      primary: '#E6EDF5',
      secondary: '#A8B5C7',
      muted: '#8E9BAA',
      inverse: '#0B0F14',
    },
    accent: {
      primary: '#34D399',
      soft: 'rgba(52, 211, 153, 0.14)',
    },
    violet: {
      border: '#C084FC',
      fill: '#231830',
      text: '#E9D5FF',
      subMult: '#C8B898',
      ctaBg: '#9333EA',
      ctaText: '#FFFFFF',
    },
    showHowAccent: '#A78BFA',
    disabled: {
      btnBg: '#1E2836',
      btnText: '#8392A6',
      keyBg: '#111720',
      keyBorder: '#2E3A4A',
      keyText: '#6B788A',
    },
    rarity: {
      plain: '#55657A',
      silver: '#9FB0C4',
      gold: '#F5B942',
      footerBg: '#141923',
      subText: '#A8B5C7',
    },
    state: {
      automatic: '#10B981',
      fluent: '#38BDF8',
      developing: '#F59E0B',
      miss: '#F87171',
      unseen: '#1E293B',
    },
  },
  light: {
    name: 'light',
    isDark: false,
    bg: {
      canvas: '#F6F7F9',
      surface: '#FFFFFF',
      elevated: '#ECEFF3',
      overlay: 'rgba(246, 247, 249, 0.94)',
    },
    border: {
      subtle: '#CBD5E1',
      strong: '#94A3B8',
    },
    text: {
      primary: '#111827',
      secondary: '#374151',
      muted: '#596778',
      inverse: '#FFFFFF',
    },
    accent: {
      primary: '#059669',
      soft: 'rgba(5, 150, 105, 0.12)',
    },
    violet: {
      border: '#7C3AED',
      fill: '#F3E8FF',
      text: '#4C1D95',
      subMult: '#5B4E37',
      ctaBg: '#7C3AED',
      ctaText: '#FFFFFF',
    },
    showHowAccent: '#6D28D9',
    disabled: {
      btnBg: '#E2E8F0',
      btnText: '#475569',
      keyBg: '#F1F5F9',
      keyBorder: '#CBD5E1',
      keyText: '#64748B',
    },
    rarity: {
      plain: '#64748B',
      silver: '#475569',
      gold: '#B45309',
      footerBg: '#141923',
      subText: '#A8B5C7',
    },
    state: {
      automatic: '#059669',
      fluent: '#0284C7',
      developing: '#D97706',
      miss: '#DC2626',
      unseen: '#E2E8F0',
    },
  },
  monochrome: {
    name: 'monochrome',
    isDark: true,
    bg: {
      canvas: '#09090B',
      surface: '#141416',
      elevated: '#1E1E22',
      overlay: 'rgba(9, 9, 11, 0.95)',
    },
    border: {
      subtle: '#2A2A30',
      strong: '#484852',
    },
    text: {
      primary: '#F4F4F5',
      secondary: '#B4B4BC',
      muted: '#9A9AA3',
      inverse: '#09090B',
    },
    accent: {
      primary: '#E4E4E7',
      soft: 'rgba(228, 228, 231, 0.14)',
    },
    violet: {
      border: '#C084FC',
      fill: '#201829',
      text: '#E9D5FF',
      subMult: '#C8B898',
      ctaBg: '#9333EA',
      ctaText: '#FFFFFF',
    },
    showHowAccent: '#C4B5FD',
    disabled: {
      btnBg: '#1E1E24',
      btnText: '#94949E',
      keyBg: '#111115',
      keyBorder: '#32323B',
      keyText: '#767680',
    },
    rarity: {
      plain: '#62626E',
      silver: '#B4B4C0',
      gold: '#F5B942',
      footerBg: '#141923',
      subText: '#A8B5C7',
    },
    state: {
      automatic: '#FAFAFA',
      fluent: '#B4B4BC',
      developing: '#D4D4D8',
      miss: '#F87171',
      unseen: '#27272A',
    },
  },
};

// Geometric sans with tabular-nums fixes monospace punctuation holes (: / ,) and '1' drift
export const MONO_FONT = Platform.select({ android: 'sans-serif', default: 'System' });
export const NUM_FONT = MONO_FONT;
