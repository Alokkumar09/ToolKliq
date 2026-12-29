import { THEME_CONFIG } from '../config/appConfig';
import type { ThemeMode, ThemeTokens } from '../types';

export function getThemeTokens(mode: ThemeMode): ThemeTokens {
  return THEME_CONFIG[mode] ?? THEME_CONFIG.dark;
}

export { THEME_CONFIG };
