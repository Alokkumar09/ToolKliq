import { createMMKV, type MMKV } from 'react-native-mmkv';
import { STORAGE_KEYS } from '../config/appConfig';
import { DEFAULT_LANGUAGE, isSupportedLanguage } from '../i18n';
import type { AppSettings, ExamPreset, HistoryItem, ThemePreference } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  language: DEFAULT_LANGUAGE,
  defaultExportLocation: 'downloads',
  notificationsEnabled: true,
  remindersEnabled: false,
  defaultDpi: 300,
  keepOriginalCopy: true,
};

function parseThemePreference(raw: unknown): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'dark';
}

const memoryFallback = new Map<string, string>();
let mmkvInstance: MMKV | null = null;

function getStorage(): MMKV | null {
  if (mmkvInstance) {
    return mmkvInstance;
  }
  try {
    mmkvInstance = createMMKV({ id: 'toolkliq.storage.v1' });
    return mmkvInstance;
  } catch {
    return null;
  }
}

function readString(key: string): string | undefined {
  const store = getStorage();
  if (store) {
    try {
      return store.getString(key);
    } catch {
      return memoryFallback.get(key);
    }
  }
  return memoryFallback.get(key);
}

function writeString(key: string, value: string): void {
  const store = getStorage();
  if (store) {
    try {
      store.set(key, value);
      return;
    } catch {
      // fall through
    }
  }
  memoryFallback.set(key, value);
}

function readBoolean(key: string, fallback: boolean): boolean {
  const store = getStorage();
  if (store) {
    try {
      const val = store.getBoolean(key);
      return typeof val === 'boolean' ? val : fallback;
    } catch {
      const mem = memoryFallback.get(key);
      return mem === undefined ? fallback : mem === 'true';
    }
  }
  const mem = memoryFallback.get(key);
  return mem === undefined ? fallback : mem === 'true';
}

function writeBoolean(key: string, value: boolean): void {
  const store = getStorage();
  if (store) {
    try {
      store.set(key, value);
      return;
    } catch {
      // fall through
    }
  }
  memoryFallback.set(key, String(value));
}

export function removeStorageKey(key: string): void {
  const store = getStorage();
  if (store) {
    try {
      store.remove(key);
    } catch {
      // ignore
    }
  }
  memoryFallback.delete(key);
}

export const AppStorage = {
  getSettings(): AppSettings {
    const raw = readString(STORAGE_KEYS.SETTINGS);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        theme: parseThemePreference(parsed.theme),
        language: isSupportedLanguage(parsed.language)
          ? parsed.language
          : DEFAULT_SETTINGS.language,
        defaultExportLocation:
          parsed.defaultExportLocation === 'gallery' ? 'gallery' : 'downloads',
        notificationsEnabled:
          typeof parsed.notificationsEnabled === 'boolean'
            ? parsed.notificationsEnabled
            : DEFAULT_SETTINGS.notificationsEnabled,
        remindersEnabled:
          typeof parsed.remindersEnabled === 'boolean'
            ? parsed.remindersEnabled
            : DEFAULT_SETTINGS.remindersEnabled,
        defaultDpi:
          typeof parsed.defaultDpi === 'number' && parsed.defaultDpi >= 72
            ? parsed.defaultDpi
            : DEFAULT_SETTINGS.defaultDpi,
        keepOriginalCopy:
          typeof parsed.keepOriginalCopy === 'boolean'
            ? parsed.keepOriginalCopy
            : DEFAULT_SETTINGS.keepOriginalCopy,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },

  setSettings(settings: AppSettings): void {
    writeString(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  },

  getHistory(): HistoryItem[] {
    const raw = readString(STORAGE_KEYS.HISTORY);
    if (!raw) {
      return [];
    }
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as HistoryItem[]) : [];
    } catch {
      return [];
    }
  },

  setHistory(items: HistoryItem[]): void {
    // Cap history log at 200 records for fast MMKV serialization.
    writeString(STORAGE_KEYS.HISTORY, JSON.stringify(items.slice(0, 200)));
  },

  getOnboardingDone(): boolean {
    return readBoolean(STORAGE_KEYS.ONBOARDING_DONE, false);
  },

  setOnboardingDone(done: boolean): void {
    writeBoolean(STORAGE_KEYS.ONBOARDING_DONE, done);
  },

  getIsPro(): boolean {
    return readBoolean(STORAGE_KEYS.IS_PRO, false);
  },

  setIsPro(isPro: boolean): void {
    writeBoolean(STORAGE_KEYS.IS_PRO, isPro);
  },

  getCustomPresets(): ExamPreset[] {
    const raw = readString(STORAGE_KEYS.RECENT_CUSTOM_PRESETS);
    if (!raw) {
      return [];
    }
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ExamPreset[]) : [];
    } catch {
      return [];
    }
  },

  setCustomPresets(presets: ExamPreset[]): void {
    writeString(STORAGE_KEYS.RECENT_CUSTOM_PRESETS, JSON.stringify(presets.slice(0, 50)));
  },
};
