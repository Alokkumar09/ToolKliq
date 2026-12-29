import { bn } from './locales/bn';
import { en } from './locales/en';
import { hi } from './locales/hi';
import { mr } from './locales/mr';
import { ta } from './locales/ta';
import { te } from './locales/te';
import type { AppLanguage, LanguageMeta, TranslationSchema } from './types';

export const DEFAULT_LANGUAGE: AppLanguage = 'en';

export const SUPPORTED_LANGUAGES: readonly LanguageMeta[] = Object.freeze([
  { code: 'en', nativeName: 'English', englishName: 'English', shortCode: 'EN' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', shortCode: 'हि' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', shortCode: 'বা' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', shortCode: 'த' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', shortCode: 'తె' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', shortCode: 'म' },
]);

const LOCALES: Readonly<Record<AppLanguage, TranslationSchema>> = {
  en,
  hi,
  bn,
  ta,
  te,
  mr,
};

export function isSupportedLanguage(code: unknown): code is AppLanguage {
  return typeof code === 'string' && code in LOCALES;
}

export function getTranslations(language: AppLanguage): TranslationSchema {
  return LOCALES[language] ?? LOCALES.en;
}

export function getLanguageMeta(language: AppLanguage): LanguageMeta {
  return (
    SUPPORTED_LANGUAGES.find(item => item.code === language) ?? SUPPORTED_LANGUAGES[0]
  );
}

/**
 * Lightweight template formatter: formatText('Hello {name}', { name: 'Asha' })
 */
export function formatText(
  template: string,
  params: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match,
  );
}

export type { AppLanguage, LanguageMeta, TranslationSchema };
