import { useSettingsStore } from '@/store/settingsStore';
import { THEMES, type ThemeTokens } from '@/theme/tokens';

export function useTheme(): ThemeTokens {
  const name = useSettingsStore((s) => s.theme);
  return THEMES[name] ?? THEMES.obsidian;
}
