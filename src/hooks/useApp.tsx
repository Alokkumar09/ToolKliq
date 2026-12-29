import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, StatusBar, useColorScheme } from 'react-native';
import type { AppDialogPayload } from '../components/AppDialogModal';
import { EXPORT_CONFIG, FEATURE_FLAGS } from '../config/appConfig';
import {
  formatText,
  getLanguageMeta,
  getTranslations,
  type AppLanguage,
  type TranslationSchema,
} from '../i18n';
import { FileExport } from '../native/ToolKliqNative';
import {
  initAdsIfEnabled,
  initSubscriptionIfEnabled,
} from '../services/monetization';
import { checkInternetConnection } from '../services/network';
import {
  initNotifications,
  requestNotificationPermission,
  showDownloadCompleteNotification,
  subscribeNotificationForegroundEvents,
  syncOfflineReminder,
} from '../services/notifications';
import { AppStorage, DEFAULT_SETTINGS } from '../storage/mmkv';
import { getThemeTokens } from '../theme';
import type {
  ActiveToolRoute,
  AppSettings,
  ExamPreset,
  ExportLocation,
  HistoryItem,
  ResultSheetPayload,
  TabKey,
  ThemeMode,
  ThemePreference,
  ThemeTokens,
  ToolDefinition,
} from '../types';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

export interface AppContextValue {
  // Hydration & startup flow
  isReady: boolean;
  showOnboarding: boolean;
  completeOnboarding: () => void;

  // Theme & design tokens
  themePreference: ThemePreference;
  themeMode: ThemeMode;
  theme: ThemeTokens;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  setThemePreference: (pref: ThemePreference) => void;

  // Localization (i18n)
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: TranslationSchema;

  // Navigation
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  activeTool: ActiveToolRoute | null;
  openTool: (tool: ToolDefinition) => void;
  closeTool: () => void;

  // Settings & feature flags
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  flags: typeof FEATURE_FLAGS;

  // Subscription / monetization
  isPro: boolean;
  setIsPro: (pro: boolean) => void;
  paywallVisible: boolean;
  openPaywall: () => void;
  closePaywall: () => void;
  shouldShowAds: boolean;

  // History log
  history: HistoryItem[];
  addHistoryItem: (item: HistoryItem) => void;
  updateHistoryItem: (id: string, patch: Partial<HistoryItem>) => void;
  deleteHistoryItem: (id: string) => void;
  clearHistory: () => void;

  // Custom exam presets (user-created / editable yearly specs)
  customPresets: ExamPreset[];
  saveCustomPreset: (preset: ExamPreset) => void;
  deleteCustomPreset: (id: string) => void;

  // Result sheet
  resultSheet: ResultSheetPayload | null;
  openResultSheet: (payload: ResultSheetPayload) => void;
  closeResultSheet: (cleanupTemp?: boolean) => void;

  // Export & cache actions
  saveResultToDevice: (
    item: {
      id: string;
      outputPath: string;
      fileName: string;
      mimeType: string;
      fileKind: 'image' | 'pdf';
    },
    overrideLocation?: ExportLocation,
  ) => Promise<boolean>;
  shareFilePath: (outputPath: string, mimeType: string) => Promise<void>;
  clearTempCache: () => Promise<number>;
  resetAllAppData: () => Promise<void>;

  // Toast notifications
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;

  // Custom modal dialog (replaces native Alert.alert)
  dialog: AppDialogPayload | null;
  showDialog: (payload: AppDialogPayload) => void;
  closeDialog: () => void;

  // Global internet connectivity (gated by FEATURE_FLAGS.REQUIRE_INTERNET)
  isOnline: boolean;
  checkingInternet: boolean;
  recheckInternet: () => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [isReady, setIsReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [customPresets, setCustomPresets] = useState<ExamPreset[]>([]);
  const [onboardingDone, setOnboardingDone] = useState(true);
  const [isProState, setIsProState] = useState(false);

  const [activeTab, setActiveTabState] = useState<TabKey>('tools');
  const [activeTool, setActiveTool] = useState<ActiveToolRoute | null>(null);
  const [resultSheet, setResultSheet] = useState<ResultSheetPayload | null>(null);
  const [paywallVisible, setPaywallVisible] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [dialog, setDialog] = useState<AppDialogPayload | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [checkingInternet, setCheckingInternet] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkingRef = useRef(false);

  const recheckInternet = useCallback(async (): Promise<boolean> => {
    if (!FEATURE_FLAGS.REQUIRE_INTERNET) {
      setIsOnline(true);
      return true;
    }
    if (checkingRef.current) {
      return isOnline;
    }
    checkingRef.current = true;
    setCheckingInternet(true);
    try {
      const online = await checkInternetConnection();
      setIsOnline(online);
      return online;
    } finally {
      checkingRef.current = false;
      setCheckingInternet(false);
    }
  }, [isOnline]);

  // Global internet monitor: checks on launch, on resume, every 12s online / 4s offline.
  useEffect(() => {
    if (!FEATURE_FLAGS.REQUIRE_INTERNET) {
      setIsOnline(true);
      return;
    }
    let active = true;
    const runCheck = async () => {
      if (checkingRef.current) {
        return;
      }
      checkingRef.current = true;
      try {
        const online = await checkInternetConnection();
        if (active) {
          setIsOnline(online);
        }
      } finally {
        checkingRef.current = false;
      }
    };

    runCheck();

    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        runCheck();
      }
    });

    const intervalMs = isOnline ? 12000 : 4000;
    const timer = setInterval(runCheck, intervalMs);

    return () => {
      active = false;
      appStateSub.remove();
      clearInterval(timer);
    };
  }, [isOnline]);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), text, tone });
      const duration = tone === 'error' ? 4200 : 2800;
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, duration);
    },
    [],
  );

  const showDialog = useCallback((payload: AppDialogPayload) => {
    setDialog(payload);
  }, []);

  const closeDialog = useCallback(() => {
    setDialog(null);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  // Hydrate persisted state from MMKV cleanly once on startup.
  useEffect(() => {
    let cancelled = false;
    const hydrate = () => {
      const storedSettings = AppStorage.getSettings();
      const storedHistory = AppStorage.getHistory();
      const storedCustomPresets = AppStorage.getCustomPresets();
      const storedOnboardingDone = AppStorage.getOnboardingDone();
      const storedIsPro = FEATURE_FLAGS.ENABLE_SUBSCRIPTION
        ? AppStorage.getIsPro()
        : false;

      if (!cancelled) {
        setSettings(storedSettings);
        setHistory(storedHistory);
        setCustomPresets(storedCustomPresets);
        setOnboardingDone(storedOnboardingDone);
        setIsProState(storedIsPro);
      }

      if (FEATURE_FLAGS.ENABLE_NOTIFICATIONS) {
        initNotifications().catch(() => {});
      }
      if (FEATURE_FLAGS.ENABLE_SUBSCRIPTION) {
        initSubscriptionIfEnabled().catch(() => {});
      }
      if (FEATURE_FLAGS.ENABLE_ADS && !storedIsPro) {
        initAdsIfEnabled(storedIsPro).catch(() => {});
      }

      setTimeout(() => {
        if (!cancelled) {
          setIsReady(true);
        }
      }, 950);
    };

    hydrate();

    const unsubscribeNotif = subscribeNotificationForegroundEvents();

    return () => {
      cancelled = true;
      unsubscribeNotif();
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const themePreference: ThemePreference = settings.theme;
  const resolvedThemeMode: ThemeMode =
    themePreference === 'system'
      ? systemColorScheme === 'light'
        ? 'light'
        : 'dark'
      : themePreference;

  const theme = useMemo(() => getThemeTokens(resolvedThemeMode), [resolvedThemeMode]);
  const t = useMemo(() => getTranslations(settings.language), [settings.language]);

  const isPro = FEATURE_FLAGS.ENABLE_SUBSCRIPTION ? isProState : false;
  const shouldShowAds = FEATURE_FLAGS.ENABLE_ADS && !isPro;
  const showOnboarding = FEATURE_FLAGS.ENABLE_ONBOARDING && !onboardingDone;

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings(prev => {
      const next: AppSettings = { ...prev, ...patch };
      AppStorage.setSettings(next);

      if (
        FEATURE_FLAGS.ENABLE_NOTIFICATIONS &&
        typeof patch.notificationsEnabled === 'boolean' &&
        patch.notificationsEnabled
      ) {
        requestNotificationPermission().catch(() => {});
      }
      if (
        FEATURE_FLAGS.ENABLE_NOTIFICATIONS &&
        typeof patch.remindersEnabled === 'boolean'
      ) {
        syncOfflineReminder(patch.remindersEnabled).catch(() => {});
      }

      return next;
    });
  }, []);

  const setThemePreference = useCallback(
    (pref: ThemePreference) => {
      updateSettings({ theme: pref });
      const labels: Record<ThemePreference, string> = {
        dark: t.settingsScreen.themeDark,
        light: t.settingsScreen.themeLight,
        system: t.settingsScreen.themeSystem,
      };
      showToast(formatText(t.toasts.themeChanged, { mode: labels[pref] }), 'info');
    },
    [showToast, t.settingsScreen.themeDark, t.settingsScreen.themeLight, t.settingsScreen.themeSystem, t.toasts.themeChanged, updateSettings],
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      setThemePreference(mode);
    },
    [setThemePreference],
  );

  const toggleTheme = useCallback(() => {
    setThemePreference(resolvedThemeMode === 'dark' ? 'light' : 'dark');
  }, [resolvedThemeMode, setThemePreference]);

  const setLanguage = useCallback(
    (lang: AppLanguage) => {
      updateSettings({ language: lang });
      const nextT = getTranslations(lang);
      const meta = getLanguageMeta(lang);
      showToast(
        formatText(nextT.toasts.languageChanged, { language: meta.nativeName }),
        'success',
      );
    },
    [showToast, updateSettings],
  );

  const completeOnboarding = useCallback(() => {
    AppStorage.setOnboardingDone(true);
    setOnboardingDone(true);
    if (FEATURE_FLAGS.ENABLE_NOTIFICATIONS && settings.notificationsEnabled) {
      requestNotificationPermission().catch(() => {});
    }
  }, [settings.notificationsEnabled]);

  const setActiveTab = useCallback((tab: TabKey) => {
    setActiveTool(null);
    setActiveTabState(tab);
  }, []);

  const openTool = useCallback((tool: ToolDefinition) => {
    setActiveTool({ tool });
  }, []);

  const closeTool = useCallback(() => {
    setActiveTool(null);
  }, []);

  const setIsPro = useCallback((pro: boolean) => {
    if (!FEATURE_FLAGS.ENABLE_SUBSCRIPTION) {
      return;
    }
    AppStorage.setIsPro(pro);
    setIsProState(pro);
  }, []);

  const openPaywall = useCallback(() => {
    if (!FEATURE_FLAGS.ENABLE_SUBSCRIPTION) {
      return;
    }
    setPaywallVisible(true);
  }, []);

  const closePaywall = useCallback(() => {
    setPaywallVisible(false);
  }, []);

  const addHistoryItem = useCallback((item: HistoryItem) => {
    setHistory(prev => {
      const next = [item, ...prev.filter(h => h.id !== item.id)].slice(0, 200);
      AppStorage.setHistory(next);
      return next;
    });
  }, []);

  const updateHistoryItem = useCallback((id: string, patch: Partial<HistoryItem>) => {
    setHistory(prev => {
      const next = prev.map(item => (item.id === id ? { ...item, ...patch } : item));
      AppStorage.setHistory(next);
      return next;
    });
  }, []);

  const deleteHistoryItem = useCallback(
    (id: string) => {
      setHistory(prev => {
        const next = prev.filter(item => item.id !== id);
        AppStorage.setHistory(next);
        return next;
      });
      showToast(t.toasts.removedFromHistory, 'info');
    },
    [showToast, t.toasts.removedFromHistory],
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    AppStorage.setHistory([]);
    showToast(t.toasts.historyCleared, 'info');
  }, [showToast, t.toasts.historyCleared]);

  const saveCustomPreset = useCallback(
    (preset: ExamPreset) => {
      const normalized: ExamPreset = { ...preset, isCustom: true };
      setCustomPresets(prev => {
        const exists = prev.some(p => p.id === normalized.id);
        const next = exists
          ? prev.map(p => (p.id === normalized.id ? normalized : p))
          : [normalized, ...prev];
        AppStorage.setCustomPresets(next);
        return next;
      });
      showToast(`Saved preset: ${normalized.name}`, 'success');
    },
    [showToast],
  );

  const deleteCustomPreset = useCallback(
    (id: string) => {
      setCustomPresets(prev => {
        const next = prev.filter(p => p.id !== id);
        AppStorage.setCustomPresets(next);
        return next;
      });
      showToast('Custom preset deleted', 'info');
    },
    [showToast],
  );

  const openResultSheet = useCallback((payload: ResultSheetPayload) => {
    setResultSheet(payload);
  }, []);

  const closeResultSheet = useCallback((cleanupTemp: boolean = false) => {
    setResultSheet(null);
    if (cleanupTemp) {
      FileExport.cleanupTempCache().catch(() => {});
    }
  }, []);

  const saveResultToDevice = useCallback(
    async (
      item: {
        id: string;
        outputPath: string;
        fileName: string;
        mimeType: string;
        fileKind: 'image' | 'pdf';
      },
      overrideLocation?: ExportLocation,
    ): Promise<boolean> => {
      const targetLocation: ExportLocation =
        item.fileKind === 'pdf'
          ? 'downloads'
          : overrideLocation ?? settings.defaultExportLocation;

      try {
        const result =
          targetLocation === 'gallery'
            ? await FileExport.saveToGallery(
                item.outputPath,
                item.fileName,
                item.mimeType,
              )
            : await FileExport.saveToDownloads(
                item.outputPath,
                item.fileName,
                item.mimeType,
              );

        updateHistoryItem(item.id, {
          savedLocation: result.location,
          savedUri: result.uri,
        });

        await showDownloadCompleteNotification({
          fileName: result.fileName,
          bytes: result.bytes,
          uri: result.uri,
          mimeType: item.mimeType,
          locationLabel:
            result.location === 'gallery'
              ? `Pictures/${EXPORT_CONFIG.GALLERY_ALBUM}`
              : `Downloads/${EXPORT_CONFIG.DOWNLOADS_SUBDIR}`,
          enabled: settings.notificationsEnabled,
        });

        showToast(formatText(t.toasts.savedTo, { path: result.savedPath }), 'success');
        return true;
      } catch (err) {
        const raw = err instanceof Error ? err.message : '';
        const friendly = /not exist|not found|enoent/i.test(raw)
          ? 'This temporary file was cleaned up. Please make it again from Tools.'
          : raw || t.toasts.saveFailed;
        showToast(friendly, 'error');
        return false;
      }
    },
    [
      settings.defaultExportLocation,
      settings.notificationsEnabled,
      showToast,
      t.toasts.saveFailed,
      t.toasts.savedTo,
      updateHistoryItem,
    ],
  );

  const shareFilePath = useCallback(
    async (outputPath: string, mimeType: string) => {
      try {
        await FileExport.shareFile(outputPath, mimeType);
      } catch (err) {
        const raw = err instanceof Error ? err.message : '';
        const friendly = /not exist|not found|enoent/i.test(raw)
          ? 'This temporary file was cleaned up. Please make it again from Tools.'
          : raw || t.toasts.shareFailed;
        showToast(friendly, 'error');
      }
    },
    [showToast, t.toasts.shareFailed],
  );

  const clearTempCache = useCallback(async (): Promise<number> => {
    try {
      const freed = await FileExport.cleanupTempCache();
      showToast(
        freed > 0
          ? formatText(t.toasts.cacheCleared, { kb: (freed / 1024).toFixed(0) })
          : t.toasts.cacheAlreadyClean,
        'success',
      );
      return freed;
    } catch {
      showToast(t.toasts.cacheClearFailed, 'error');
      return 0;
    }
  }, [
    showToast,
    t.toasts.cacheAlreadyClean,
    t.toasts.cacheClearFailed,
    t.toasts.cacheCleared,
  ]);

  const resetAllAppData = useCallback(async (): Promise<void> => {
    setHistory([]);
    AppStorage.setHistory([]);
    setCustomPresets([]);
    AppStorage.setCustomPresets([]);
    try {
      await FileExport.cleanupTempCache();
    } catch {
      // Safe no-op if cache is already empty.
    }
    showToast(t.toasts.allDataCleared, 'success');
  }, [showToast, t.toasts.allDataCleared]);

  const contextValue = useMemo<AppContextValue>(
    () => ({
      isReady,
      showOnboarding,
      completeOnboarding,
      themePreference,
      themeMode: resolvedThemeMode,
      theme,
      toggleTheme,
      setThemeMode,
      setThemePreference,
      language: settings.language,
      setLanguage,
      t,
      activeTab,
      setActiveTab,
      activeTool,
      openTool,
      closeTool,
      settings,
      updateSettings,
      flags: FEATURE_FLAGS,
      isPro,
      setIsPro,
      paywallVisible,
      openPaywall,
      closePaywall,
      shouldShowAds,
      history,
      addHistoryItem,
      updateHistoryItem,
      deleteHistoryItem,
      clearHistory,
      customPresets,
      saveCustomPreset,
      deleteCustomPreset,
      resultSheet,
      openResultSheet,
      closeResultSheet,
      saveResultToDevice,
      shareFilePath,
      clearTempCache,
      resetAllAppData,
      toast,
      showToast,
      dismissToast,
      dialog,
      showDialog,
      closeDialog,
      isOnline,
      checkingInternet,
      recheckInternet,
    }),
    [
      activeTab,
      activeTool,
      addHistoryItem,
      checkingInternet,
      clearHistory,
      clearTempCache,
      closeDialog,
      closePaywall,
      closeResultSheet,
      closeTool,
      completeOnboarding,
      customPresets,
      deleteCustomPreset,
      deleteHistoryItem,
      dialog,
      dismissToast,
      history,
      isOnline,
      isPro,
      isReady,
      openPaywall,
      openResultSheet,
      openTool,
      paywallVisible,
      recheckInternet,
      resolvedThemeMode,
      resultSheet,
      resetAllAppData,
      saveCustomPreset,
      saveResultToDevice,
      setActiveTab,
      setIsPro,
      setLanguage,
      setThemeMode,
      setThemePreference,
      settings,
      shareFilePath,
      shouldShowAds,
      showDialog,
      showOnboarding,
      showToast,
      t,
      theme,
      themePreference,
      toast,
      toggleTheme,
      updateHistoryItem,
      updateSettings,
    ],
  );

  return (
    <AppContext.Provider value={contextValue}>
      <StatusBar barStyle={theme.colors.statusBarStyle} />
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
