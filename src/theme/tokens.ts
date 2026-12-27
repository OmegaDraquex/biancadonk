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
      secondary: '#8FA0B5',
      muted: '#5D6E82',
      inverse: '#0B0F14',
    },
    accent: {
      primary: '#34D399',
      soft: 'rgba(52, 211, 153, 0.14)',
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
      subtle: '#D7DEE7',
      strong: '#B7C4D4',
    },
    text: {
      primary: '#111827',
      secondary: '#526071',
      muted: '#7B8A9C',
      inverse: '#FFFFFF',
    },
    accent: {
      primary: '#059669',
      soft: 'rgba(5, 150, 105, 0.12)',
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
      strong: '#3F3F46',
    },
    text: {
      primary: '#F4F4F5',
      secondary: '#A1A1AA',
      muted: '#6B6B73',
      inverse: '#09090B',
    },
    accent: {
      primary: '#E4E4E7',
      soft: 'rgba(228, 228, 231, 0.12)',
    },
    state: {
      automatic: '#FAFAFA',
      fluent: '#A1A1AA',
      developing: '#71717A',
      miss: '#52525B',
      unseen: '#27272A',
    },
  },
};

export const MONO_FONT = 'monospace';
