import { buildToolListRows } from '../src/data/toolsCatalog';
import {
  formatText,
  getLanguageMeta,
  getTranslations,
  SUPPORTED_LANGUAGES,
} from '../src/i18n';
import { getThemeTokens } from '../src/theme';

function collectLeaves(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeaves(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe('ToolKliq i18n & theme system', () => {
  const baseKeys = collectLeaves(getTranslations('en') as unknown as Record<string, unknown>);

  test('all 6 supported languages have 100% key parity and non-empty strings', () => {
    expect(SUPPORTED_LANGUAGES.map(l => l.code)).toEqual([
      'en',
      'hi',
      'bn',
      'ta',
      'te',
      'mr',
    ]);

    for (const meta of SUPPORTED_LANGUAGES) {
      const dict = getTranslations(meta.code);
      const keys = collectLeaves(dict as unknown as Record<string, unknown>);
      expect(keys).toEqual(baseKeys);
      expect(getLanguageMeta(meta.code).nativeName.length).toBeGreaterThan(0);
    }
  });

  test('formatText interpolates dynamic placeholders safely', () => {
    expect(formatText('Output at {dpi} DPI: {w}×{h} px', { dpi: 300, w: 413, h: 531 })).toBe(
      'Output at 300 DPI: 413×531 px',
    );
    expect(formatText('Keep {unknown}', {})).toBe('Keep {unknown}');
  });

  test('buildToolListRows localizes section headers and tool titles', () => {
    const hi = getTranslations('hi');
    const rows = buildToolListRows('', 'all', hi);
    const pdfHeader = rows.find(r => r.type === 'header' && r.section === 'pdf');
    expect(pdfHeader?.type === 'header' && pdfHeader.title).toBe(hi.toolsScreen.sectionPdfTitle);

    const searchRows = buildToolListRows('ssc', 'all', hi);
    expect(
      searchRows.some(
        r => r.type === 'list_row' && r.tool.preset?.name === hi.presets.ssc_photo.name,
      ),
    ).toBe(true);
  });

  test('theme tokens expose crisp dark and light palettes', () => {
    const dark = getThemeTokens('dark');
    const light = getThemeTokens('light');
    expect(dark.mode).toBe('dark');
    expect(light.mode).toBe('light');
    expect(dark.colors.statusBarStyle).toBe('light-content');
    expect(light.colors.statusBarStyle).toBe('dark-content');
    expect(dark.colors.background).not.toBe(light.colors.background);
  });
});
