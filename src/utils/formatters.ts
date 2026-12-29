import { APP_NAME } from '../config/appConfig';
import type { ImageOutputFormat } from '../types';

export function formatKB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 KB';
  }
  const kb = bytes / 1024;
  if (kb < 10) {
    return `${kb.toFixed(1)} KB`;
  }
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatSavingsPercent(originalBytes: number, outputBytes: number): string {
  if (!originalBytes || originalBytes <= 0) {
    return '0%';
  }
  const delta = ((originalBytes - outputBytes) / originalBytes) * 100;
  if (delta >= 0) {
    return `−${Math.round(delta)}%`;
  }
  return `+${Math.round(Math.abs(delta))}%`;
}

export function cmToPx(cm: number, dpi: number = 300): number {
  if (!Number.isFinite(cm) || cm <= 0) {
    return 0;
  }
  return Math.max(1, Math.round((cm / 2.54) * dpi));
}

export function pxToCm(px: number, dpi: number = 300): string {
  if (!Number.isFinite(px) || px <= 0 || dpi <= 0) {
    return '0.0';
  }
  return ((px / dpi) * 2.54).toFixed(1);
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) {
    return 'Just now';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return `${diffHr}h ago`;
  }
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  const d = new Date(timestamp);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function formatTodayDOP(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function sanitizeFileName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export function getExtensionForFormat(format: ImageOutputFormat): string {
  switch (format) {
    case 'PNG':
      return 'png';
    case 'WEBP':
      return 'webp';
    case 'BMP':
      return 'bmp';
    case 'ICO':
      return 'ico';
    case 'JPEG':
    default:
      return 'jpg';
  }
}

export function getMimeForFormat(format: ImageOutputFormat): string {
  switch (format) {
    case 'PNG':
      return 'image/png';
    case 'WEBP':
      return 'image/webp';
    case 'BMP':
      return 'image/bmp';
    case 'ICO':
      return 'image/x-icon';
    case 'JPEG':
    default:
      return 'image/jpeg';
  }
}

export function generateOutputFileName(prefix: string, extension: string): string {
  const safeApp = sanitizeFileName(APP_NAME) || 'App';
  const safe = sanitizeFileName(prefix) || safeApp.toLowerCase();
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '_',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');
  return `${safeApp}_${safe}_${stamp}.${extension}`;
}

/**
 * Parses a human page selection like "1, 3-5, 8" into 0-based sorted unique page indices.
 */
export function parsePageIndices(input: string, maxPages?: number): number[] {
  const trimmed = input.trim();
  if (!trimmed) {
    return [];
  }
  const result = new Set<number>();
  const parts = trimmed.split(',');
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) {
      continue;
    }
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map(s => s.trim());
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (Number.isNaN(start) || Number.isNaN(end) || start < 1 || end < 1) {
        continue;
      }
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let i = lo; i <= hi; i += 1) {
        if (!maxPages || i <= maxPages) {
          result.add(i - 1);
        }
      }
    } else {
      const num = parseInt(part, 10);
      if (!Number.isNaN(num) && num >= 1) {
        if (!maxPages || num <= maxPages) {
          result.add(num - 1);
        }
      }
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

/**
 * Parses a page order string like "3, 1, 2-4, 1" into 0-based indices preserving exact order & duplicates.
 */
export function parseOrderedPageIndices(input: string, maxPages?: number): number[] {
  const trimmed = input.trim();
  if (!trimmed) {
    return [];
  }
  const result: number[] = [];
  const parts = trimmed.split(',');
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) {
      continue;
    }
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map(s => s.trim());
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (Number.isNaN(start) || Number.isNaN(end) || start < 1 || end < 1) {
        continue;
      }
      const step = start <= end ? 1 : -1;
      for (let i = start; step > 0 ? i <= end : i >= end; i += step) {
        if (!maxPages || i <= maxPages) {
          result.push(i - 1);
        }
      }
    } else {
      const num = parseInt(part, 10);
      if (!Number.isNaN(num) && num >= 1 && (!maxPages || num <= maxPages)) {
        result.push(num - 1);
      }
    }
  }
  return result;
}

export function isWithinPresetRange(
  bytes: number,
  minKB?: number,
  maxKB?: number,
): boolean | undefined {
  if (minKB === undefined && maxKB === undefined) {
    return undefined;
  }
  const kb = bytes / 1024;
  if (minKB !== undefined && kb < minKB) {
    return false;
  }
  if (maxKB !== undefined && kb > maxKB) {
    return false;
  }
  return true;
}

export function toFileUri(pathOrUri: string): string {
  if (!pathOrUri) {
    return '';
  }
  if (
    pathOrUri.startsWith('file://') ||
    pathOrUri.startsWith('content://') ||
    pathOrUri.startsWith('http://') ||
    pathOrUri.startsWith('https://')
  ) {
    return pathOrUri;
  }
  return `file://${pathOrUri}`;
}

export function stripFileScheme(pathOrUri: string): string {
  return pathOrUri.startsWith('file://') ? pathOrUri.slice(7) : pathOrUri;
}
