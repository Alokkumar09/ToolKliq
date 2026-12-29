export type ThemeMode = 'dark' | 'light';

export type ThemePreference = 'system' | 'dark' | 'light';

export type { AppLanguage } from '../i18n/types';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderSubtle: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  overlay: string;
  cardShadow: string;
  tabBar: string;
  statusBarStyle: 'light-content' | 'dark-content';
}

export interface ThemeSpacing {
  xxs: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xxl: number;
}

export interface ThemeRadius {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  pill: number;
}

export interface ThemeTypography {
  display: { fontSize: number; lineHeight: number; fontWeight: '700' | '800' };
  title: { fontSize: number; lineHeight: number; fontWeight: '700' };
  heading: { fontSize: number; lineHeight: number; fontWeight: '600' | '700' };
  subheading: { fontSize: number; lineHeight: number; fontWeight: '600' };
  body: { fontSize: number; lineHeight: number; fontWeight: '400' | '500' };
  bodySmall: { fontSize: number; lineHeight: number; fontWeight: '400' | '500' };
  caption: { fontSize: number; lineHeight: number; fontWeight: '500' | '600' };
  label: { fontSize: number; lineHeight: number; fontWeight: '700' };
}

export interface ThemeTokens {
  mode: ThemeMode;
  colors: ThemeColors;
  spacing: ThemeSpacing;
  borderRadius: ThemeRadius;
  typography: ThemeTypography;
}

export type ImageOutputFormat = 'JPEG' | 'PNG' | 'WEBP' | 'BMP' | 'ICO';

export type ImageEnhanceMode = 'none' | 'auto' | 'clarity' | 'bw' | 'vivid';

export type PresetCategory = 'photo' | 'signature' | 'thumb' | 'passport';

export interface ExamPreset {
  id: string;
  name: string;
  shortName: string;
  authority: string;
  category: PresetCategory;
  minKB: number;
  maxKB: number;
  widthPx: number;
  heightPx: number;
  format: ImageOutputFormat;
  requiresStamp?: boolean;
  description: string;
  tags: string[];
  aspectHint: string;
  isCustom?: boolean;
}

export type ToolKind =
  | 'preset'
  | 'compress_kb'
  | 'resize'
  | 'convert'
  | 'img_to_pdf'
  | 'merge_pdf'
  | 'split_pdf'
  | 'id_card_a4'
  | 'compress_pdf'
  | 'pdf_to_jpg'
  | 'watermark_pdf'
  | 'rotate_pdf'
  | 'page_numbers'
  | 'crop_pdf'
  | 'organize_pdf'
  | 'long_image'
  | 'batch_convert';

export type ToolSection = 'presets' | 'image' | 'pdf';

export interface ToolDefinition {
  id: string;
  kind: ToolKind;
  section: ToolSection;
  title: string;
  subtitle: string;
  badge?: string;
  iconKey:
    | 'photo'
    | 'signature'
    | 'passport'
    | 'thumb'
    | 'stamp'
    | 'compress'
    | 'resize'
    | 'convert'
    | 'pdf'
    | 'merge'
    | 'split'
    | 'idcard'
    | 'pdf_compress'
    | 'pdf_jpg'
    | 'watermark'
    | 'rotate'
    | 'pagenum'
    | 'crop'
    | 'organize'
    | 'long_image'
    | 'batch';
  preset?: ExamPreset;
  keywords: string[];
}

export type ToolListRow =
  | {
      type: 'header';
      id: string;
      title: string;
      subtitle: string;
      count: number;
      section: ToolSection;
    }
  | {
      type: 'tile_row';
      id: string;
      items: ToolDefinition[];
    }
  | {
      type: 'list_row';
      id: string;
      tool: ToolDefinition;
    }
  | {
      type: 'empty';
      id: string;
      message: string;
    };

export type ExportLocation = 'downloads' | 'gallery';

export type OutputFileKind = 'image' | 'pdf';

export interface HistoryItem {
  id: string;
  fileName: string;
  fileKind: OutputFileKind;
  mimeType: string;
  sourceUri: string;
  outputPath: string;
  previewUri: string;
  originalBytes: number;
  outputBytes: number;
  widthPx?: number;
  heightPx?: number;
  pageCount?: number;
  format: string;
  toolTitle: string;
  presetName?: string;
  minKB?: number;
  maxKB?: number;
  passedLimit?: boolean;
  createdAt: number;
  savedLocation?: ExportLocation;
  savedUri?: string;
}

export interface AppSettings {
  theme: ThemePreference;
  language: import('../i18n/types').AppLanguage;
  defaultExportLocation: ExportLocation;
  notificationsEnabled: boolean;
  remindersEnabled: boolean;
  defaultDpi: number;
  keepOriginalCopy: boolean;
}

export interface ImageProcessOptions {
  uri: string;
  outputFormat: ImageOutputFormat;
  targetWidth?: number;
  targetHeight?: number;
  minKB?: number;
  maxKB?: number;
  targetKB?: number;
  cropToExact?: boolean;
  stampName?: string;
  stampDate?: string;
  outputFileName?: string;
  enhance?: ImageEnhanceMode;
  quality?: number;
  preserveAlpha?: boolean;
}

export interface ImageProcessResult {
  outputPath: string;
  outputUri: string;
  fileName: string;
  mimeType: string;
  originalBytes: number;
  outputBytes: number;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  format: ImageOutputFormat;
  qualityUsed: number;
  scaledDown: boolean;
}

export interface PdfProcessResult {
  outputPath: string;
  outputUri: string;
  fileName: string;
  mimeType: 'application/pdf';
  originalBytes: number;
  outputBytes: number;
  pageCount: number;
  targetMet?: boolean;
}

export interface NativeExportResult {
  uri: string;
  fileName: string;
  savedPath: string;
  bytes: number;
  location: ExportLocation;
}

export interface ResultSheetPayload {
  id: string;
  fileName: string;
  fileKind: OutputFileKind;
  mimeType: string;
  originalUri: string;
  outputPath: string;
  previewUri: string;
  originalBytes: number;
  outputBytes: number;
  widthPx?: number;
  heightPx?: number;
  pageCount?: number;
  format: string;
  toolTitle: string;
  presetName?: string;
  minKB?: number;
  maxKB?: number;
  passedLimit?: boolean;
  qualityUsed?: number;
  isFromHistory?: boolean;
  outputPaths?: string[];
  outputFileNames?: string[];
}

export type TabKey = 'tools' | 'history' | 'settings';

export interface ActiveToolRoute {
  tool: ToolDefinition;
}
