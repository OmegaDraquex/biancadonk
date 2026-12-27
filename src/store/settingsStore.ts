import { create } from 'zustand';
import { getAppState, setAppState } from '@/db/repositories';
import type { ThemeName } from '@/theme/tokens';

const SETTINGS_KEY = 'biancadonk_v2_prefs';

export interface SettingsState {
  hydrated: boolean;
  theme: ThemeName;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  hydrate: () => void;
  setTheme: (theme: ThemeName) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
}

const DEFAULTS = {
  theme: 'obsidian' as ThemeName,
  soundEnabled: true,
  hapticsEnabled: true,
};

function persist(s: SettingsState): void {
  setAppState(
    SETTINGS_KEY,
    JSON.stringify({
      theme: s.theme,
      soundEnabled: s.soundEnabled,
      hapticsEnabled: s.hapticsEnabled,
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
}));
