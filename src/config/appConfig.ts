import type { ThemeMode, ThemeTokens } from '../types';

export const APP_NAME = 'ToolKliq';
export const APP_TAGLINE = 'Easy Photo, Exam Size & PDF Helper';
export const PACKAGE_ID = 'com.mindkliq.toolkliq';
export const APP_VERSION = '1.0.4';

/**
 * Centralized monetization & feature toggles.
 * Flipping any flag here cleanly disables/hides its UI, hooks, and SDK init app-wide.
 */
export const FEATURE_FLAGS = Object.freeze({
  ENABLE_ADS: false,
  ENABLE_SUBSCRIPTION: false,
  ENABLE_NOTIFICATIONS: true,
  ENABLE_ONBOARDING: true,
  REQUIRE_INTERNET: true,
});

export const EXPORT_CONFIG = Object.freeze({
  DOWNLOADS_SUBDIR: APP_NAME,
  GALLERY_ALBUM: APP_NAME,
  FILE_PROVIDER_AUTHORITY: `${PACKAGE_ID}.fileprovider`,
});

export const AD_CONFIG = Object.freeze({
  // Official Google AdMob test unit IDs — replace with production IDs before release.
  ANDROID_BANNER_UNIT_ID: 'ca-app-pub-3940256099942544/6300978111',
  ANDROID_REWARDED_UNIT_ID: 'ca-app-pub-3940256099942544/5224354917',
});

export const SUBSCRIPTION_CONFIG = Object.freeze({
  LIFETIME_PRO_SKU: `${PACKAGE_ID}.pro.lifetime`,
  DISPLAY_PRICE_FALLBACK: '₹149',
  PRODUCT_TITLE: 'Remove Ads Forever',
  PRODUCT_SUBTITLE: 'Pay once · No ads ever · Fast & private',
});

/**
 * Owner & parent company details — edit once here to update Settings, Footer, and Disclaimer.
 * Leave any optional field blank ('') to hide that row automatically in Settings.
 */
export const OWNER_CONFIG = Object.freeze({
  OWNER_NAME: 'MindKliq Team' as string,
  PARENT_COMPANY: 'MindKliq Technology' as string,
  SUPPORT_EMAIL: 'support@mindkliq.com' as string,
  WEBSITE_URL: 'https://toolkliq.mindkliq.com' as string,
  COUNTRY: 'Bengaluru, Karnataka, India' as string,
  COPYRIGHT_YEAR: '2026' as string,
});

/**
 * Play Store & legal links — set live hosted URLs before publishing to Google Play Console.
 * When a URL is blank, Settings safely shows the built-in in-app summary instead of a broken link.
 */
export const LEGAL_CONFIG = Object.freeze({
  DEVELOPER_NAME: OWNER_CONFIG.PARENT_COMPANY,
  SUPPORT_EMAIL: OWNER_CONFIG.SUPPORT_EMAIL,
  PRIVACY_POLICY_URL: 'https://toolkliq.mindkliq.com/privacy-policy' as string,
  TERMS_URL: 'https://toolkliq.mindkliq.com/terms' as string,
  AD_CHOICES_URL: 'https://adssettings.google.com' as string,
  PLAY_STORE_URL: `https://play.google.com/store/apps/details?id=${PACKAGE_ID}` as string,
});

export const STORAGE_KEYS = Object.freeze({
  SETTINGS: 'toolkliq.settings.v1',
  HISTORY: 'toolkliq.history.v1',
  ONBOARDING_DONE: 'toolkliq.onboarding_done.v1',
  IS_PRO: 'toolkliq.is_pro.v1',
  RECENT_CUSTOM_PRESETS: 'toolkliq.custom_presets.v1',
});

const SPACING = Object.freeze({
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
});

const BORDER_RADIUS = Object.freeze({
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
});

const TYPOGRAPHY = Object.freeze({
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800' as const },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const },
  heading: { fontSize: 17, lineHeight: 23, fontWeight: '700' as const },
  subheading: { fontSize: 15, lineHeight: 20, fontWeight: '600' as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  bodySmall: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: { fontSize: 11, lineHeight: 15, fontWeight: '600' as const },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '700' as const },
});

export const THEME_CONFIG: Readonly<Record<ThemeMode, ThemeTokens>> = Object.freeze({
  dark: {
    mode: 'dark',
    colors: {
      background: '#090F17',
      surface: '#111A26',
      surfaceElevated: '#172334',
      surfaceMuted: '#0D1520',
      border: '#233247',
      borderSubtle: '#1A2738',
      text: '#F1F5F9',
      textSecondary: '#B6C4D6',
      textMuted: '#7E90A8',
      primary: '#10B981',
      primaryPressed: '#059669',
      primarySoft: 'rgba(16, 185, 129, 0.14)',
      primaryText: '#052E1E',
      accent: '#34D399',
      success: '#10B981',
      successSoft: 'rgba(16, 185, 129, 0.16)',
      warning: '#F59E0B',
      warningSoft: 'rgba(245, 158, 11, 0.16)',
      danger: '#EF4444',
      dangerSoft: 'rgba(239, 68, 68, 0.16)',
      overlay: 'rgba(4, 8, 14, 0.72)',
      cardShadow: '#000000',
      tabBar: '#0D1520',
      statusBarStyle: 'light-content',
    },
    spacing: SPACING,
    borderRadius: BORDER_RADIUS,
    typography: TYPOGRAPHY,
  },
  light: {
    mode: 'light',
    colors: {
      background: '#F4F7FA',
      surface: '#FFFFFF',
      surfaceElevated: '#FFFFFF',
      surfaceMuted: '#EBF0F5',
      border: '#D6E0EA',
      borderSubtle: '#E4ECF3',
      text: '#0F172A',
      textSecondary: '#334155',
      textMuted: '#64748B',
      primary: '#059669',
      primaryPressed: '#047857',
      primarySoft: 'rgba(5, 150, 105, 0.11)',
      primaryText: '#FFFFFF',
      accent: '#10B981',
      success: '#059669',
      successSoft: 'rgba(5, 150, 105, 0.12)',
      warning: '#D97706',
      warningSoft: 'rgba(217, 119, 6, 0.12)',
      danger: '#DC2626',
      dangerSoft: 'rgba(220, 38, 38, 0.11)',
      overlay: 'rgba(15, 23, 42, 0.48)',
      cardShadow: '#0F172A',
      tabBar: '#FFFFFF',
      statusBarStyle: 'dark-content',
    },
    spacing: SPACING,
    borderRadius: BORDER_RADIUS,
    typography: TYPOGRAPHY,
  },
});

export const BRAND_CONFIG = Object.freeze({
  APP_NAME,
  APP_TAGLINE,
  PACKAGE_ID,
  APP_VERSION,
  FEATURE_FLAGS,
  THEME_CONFIG,
  EXPORT_CONFIG,
  AD_CONFIG,
  SUBSCRIPTION_CONFIG,
});

export { AppLogo as APP_LOGO_COMPONENT } from '../components/AppLogo';
