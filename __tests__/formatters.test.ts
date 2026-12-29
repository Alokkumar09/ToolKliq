import { buildToolListRows, EXAM_PRESETS } from '../src/data/toolsCatalog';
import {
  cmToPx,
  formatKB,
  formatSavingsPercent,
  isWithinPresetRange,
  parsePageIndices,
} from '../src/utils/formatters';

describe('ToolKliq utilities & catalog', () => {
  test('formats byte sizes cleanly', () => {
    expect(formatKB(0)).toBe('0 KB');
    expect(formatKB(1536)).toBe('1.5 KB');
    expect(formatKB(35 * 1024)).toBe('35 KB');
    expect(formatKB(2 * 1024 * 1024)).toBe('2.00 MB');
  });

  test('computes savings percentages', () => {
    expect(formatSavingsPercent(1000, 400)).toBe('−60%');
    expect(formatSavingsPercent(1000, 1200)).toBe('+20%');
  });

  test('converts cm to px at 300 DPI', () => {
    expect(cmToPx(3.5, 300)).toBe(413);
    expect(cmToPx(4.5, 300)).toBe(531);
  });

  test('parses PDF split page ranges into sorted 0-based indices', () => {
    expect(parsePageIndices('1, 3-5, 2, 10', 6)).toEqual([0, 1, 2, 3, 4]);
    expect(parsePageIndices('')).toEqual([]);
  });

  test('validates preset KB limits accurately', () => {
    expect(isWithinPresetRange(30 * 1024, 20, 50)).toBe(true);
    expect(isWithinPresetRange(10 * 1024, 20, 50)).toBe(false);
    expect(isWithinPresetRange(60 * 1024, 20, 50)).toBe(false);
  });

  test('includes required govt exam presets and sections', () => {
    const ids = EXAM_PRESETS.map(p => p.id);
    expect(ids).toContain('ssc_photo');
    expect(ids).toContain('ssc_signature');
    expect(ids).toContain('upsc_photo');
    expect(ids).toContain('rrb_photo');
    expect(ids).toContain('banking_photo');
    expect(ids).toContain('passport_photo');
    expect(ids).toContain('thumbprint');
    expect(ids).toContain('photo_dop_stamp');

    const rows = buildToolListRows('ssc');
    expect(
      rows.some(r => r.type === 'list_row' && r.tool.preset?.id === 'ssc_photo'),
    ).toBe(true);
    expect(rows.some(r => r.type === 'header')).toBe(true);

    const allRows = buildToolListRows('');
    const headers = allRows.filter(r => r.type === 'header').map(r => r.section);
    expect(headers).toEqual(['pdf', 'image', 'presets']);

    // Verify 3-column packing for PDF/Image grids and list_row for Govt Exam Presets
    const tileRows = allRows.filter(r => r.type === 'tile_row');
    expect(tileRows.every(r => r.items.length >= 1 && r.items.length <= 3)).toBe(true);
    expect(allRows.some(r => r.type === 'list_row' && r.tool.section === 'presets')).toBe(true);

    // Verify user-created custom presets appear first in presets section
    const customRows = buildToolListRows('', 'presets', undefined, [
      {
        id: 'custom_neet_2027',
        name: 'NEET 2027 Photo',
        shortName: 'NEET 2027',
        authority: 'NTA',
        category: 'photo',
        minKB: 10,
        maxKB: 200,
        widthPx: 350,
        heightPx: 450,
        format: 'JPEG',
        description: 'Custom test preset',
        tags: ['neet', '2027'],
        aspectHint: '350 × 450 px',
        isCustom: true,
      },
    ]);
    const firstPresetRow = customRows.find(r => r.type === 'list_row');
    expect(firstPresetRow?.type === 'list_row' && firstPresetRow.tool.preset?.id).toBe(
      'custom_neet_2027',
    );
    expect(firstPresetRow?.type === 'list_row' && firstPresetRow.tool.preset?.isCustom).toBe(true);
  });
});
