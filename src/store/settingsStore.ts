import { create } from 'zustand';
import { getAppState, setAppState } from '@/db/repositories';
import type { ThemeName } from '@/theme/tokens';

const SETTINGS_KEY = 'biancadonk_v2_prefs';

export interface SettingsState {
  hydrated: boolean;
  theme: ThemeName;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  autoAdvanceIntegers: boolean;
  leftHandedKeypad: boolean;
  hydrate: () => void;
  setTheme: (theme: ThemeName) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setAutoAdvanceIntegers: (enabled: boolean) => void;
  setLeftHandedKeypad: (enabled: boolean) => void;
}

const DEFAULTS = {
  theme: 'obsidian' as ThemeName,
  soundEnabled: true,
  hapticsEnabled: true,
  autoAdvanceIntegers: false, // Explicit ✓ Submit by default
  leftHandedKeypad: false,
};

function persist(s: SettingsState): void {
  setAppState(
    SETTINGS_KEY,
    JSON.stringify({
      theme: s.theme,
      soundEnabled: s.soundEnabled,
      hapticsEnabled: s.hapticsEnabled,
      autoAdvanceIntegers: s.autoAdvanceIntegers,
      leftHandedKeypad: s.leftHandedKeypad,
    })
  );
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  hydrated: false,
  ...DEFAULTS,

  hydrate: () => {
    try {
      const raw = getAppState(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<typeof DEFAULTS>;
        set({
          theme: parsed.theme ?? DEFAULTS.theme,
          soundEnabled: parsed.soundEnabled ?? DEFAULTS.soundEnabled,
          hapticsEnabled: parsed.hapticsEnabled ?? DEFAULTS.hapticsEnabled,
          autoAdvanceIntegers: parsed.autoAdvanceIntegers ?? DEFAULTS.autoAdvanceIntegers,
          leftHandedKeypad: parsed.leftHandedKeypad ?? DEFAULTS.leftHandedKeypad,
          hydrated: true,
        });
        return;
      }
    } catch {
      // ignore
    }
    set({ ...DEFAULTS, hydrated: true });
  },

  setTheme: (theme) => {
    set({ theme });
    persist(get());
  },
  setSoundEnabled: (soundEnabled) => {
    set({ soundEnabled });
    persist(get());
  },
  setHapticsEnabled: (hapticsEnabled) => {
    set({ hapticsEnabled });
    persist(get());
  },
  setAutoAdvanceIntegers: (autoAdvanceIntegers) => {
    set({ autoAdvanceIntegers });
    persist(get());
  },
  setLeftHandedKeypad: (leftHandedKeypad) => {
    set({ leftHandedKeypad });
    persist(get());
  },
}));
