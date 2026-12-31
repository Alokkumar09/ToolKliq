import presetsData from './presets.json';
import { formatText, type TranslationSchema } from '../i18n';
import type { ExamPreset, ToolDefinition, ToolListRow, ToolSection } from '../types';

export const EXAM_PRESETS: readonly ExamPreset[] = presetsData as ExamPreset[];

function presetIconKey(preset: ExamPreset): ToolDefinition['iconKey'] {
  if (preset.requiresStamp) {
    return 'stamp';
  }
  switch (preset.category) {
    case 'signature':
      return 'signature';
    case 'passport':
      return 'passport';
    case 'thumb':
      return 'thumb';
    case 'photo':
    default:
      return 'photo';
  }
}

export const PRESET_TOOLS: readonly ToolDefinition[] = EXAM_PRESETS.map(preset => ({
  id: `preset_${preset.id}`,
  kind: 'preset',
  section: 'presets',
  title: preset.name,
  subtitle: `${preset.minKB}–${preset.maxKB} KB · ${preset.widthPx}×${preset.heightPx} px`,
  badge: preset.requiresStamp ? 'DOP' : preset.format,
  iconKey: presetIconKey(preset),
  preset,
  keywords: [
    preset.name.toLowerCase(),
    preset.shortName.toLowerCase(),
    preset.authority.toLowerCase(),
    preset.category,
    'reduce',
    'reduce size',
    'kb',
    ...preset.tags,
  ],
}));

export const IMAGE_TOOLS: readonly ToolDefinition[] = [
  {
    id: 'tool_compress_kb',
    kind: 'compress_kb',
    section: 'image',
    title: 'Shrink to KB',
    subtitle: 'Make your photo fit any KB size limit',
    badge: 'EXACT',
    iconKey: 'compress',
    keywords: [
      'compress',
      'kb',
      'mb',
      'reduce',
      'reduce size',
      'reduce kb',
      'reduce photo',
      'size',
      'shrink',
      'small',
      'exact',
      'jpeg',
    ],
  },
  {
    id: 'tool_resize',
    kind: 'resize',
    section: 'image',
    title: 'Resize Photo',
    subtitle: 'Change width & height in pixels or cm',
    badge: 'PX/CM',
    iconKey: 'resize',
    keywords: ['resize', 'reduce', 'reduce size', 'width', 'height', 'pixel', 'cm', 'dpi', 'crop', 'size'],
  },
  {
    id: 'tool_convert',
    kind: 'convert',
    section: 'image',
    title: 'Change Format',
    subtitle: 'Switch between JPG, PNG, WebP, BMP & ICO',
    badge: '5 FMT',
    iconKey: 'convert',
    keywords: ['convert', 'format', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'ico', 'heic', 'avif'],
  },
  {
    id: 'tool_long_image',
    kind: 'long_image',
    section: 'image',
    title: 'Long Photo',
    subtitle: 'Join multiple photos side by side or top to bottom',
    badge: 'JOIN',
    iconKey: 'long_image',
    keywords: ['long', 'merge', 'stitch', 'combine', 'join', 'scroll', 'vertical', 'horizontal'],
  },
  {
    id: 'tool_batch_convert',
    kind: 'batch_convert',
    section: 'image',
    title: 'Convert Many',
    subtitle: 'Change many photos at once and save as a ZIP',
    badge: 'ZIP',
    iconKey: 'batch',
    keywords: ['batch', 'bulk', 'multiple', 'many', 'zip', 'convert', 'images'],
  },
];

export const PDF_TOOLS: readonly ToolDefinition[] = [
  {
    id: 'tool_img_to_pdf',
    kind: 'img_to_pdf',
    section: 'pdf',
    title: 'Photos to PDF',
    subtitle: 'Turn 1 or more photos into a clean PDF',
    badge: 'A4',
    iconKey: 'pdf',
    keywords: ['image', 'photo', 'pdf', 'a4', 'convert', 'scan'],
  },
  {
    id: 'tool_merge_pdf',
    kind: 'merge_pdf',
    section: 'pdf',
    title: 'Join PDFs',
    subtitle: 'Combine 2 or more PDF files into one',
    badge: 'MULTI',
    iconKey: 'merge',
    keywords: ['merge', 'combine', 'join', 'pdf'],
  },
  {
    id: 'tool_split_pdf',
    kind: 'split_pdf',
    section: 'pdf',
    title: 'Pick Pages',
    subtitle: 'Save only the pages you need from a PDF',
    badge: 'PAGES',
    iconKey: 'split',
    keywords: ['split', 'extract', 'pick', 'pages', 'cut', 'pdf'],
  },
  {
    id: 'tool_id_card_a4',
    kind: 'id_card_a4',
    section: 'pdf',
    title: 'ID Card Sheet',
    subtitle: 'Put front & back of an ID card on one page',
    badge: 'FRONT+BACK',
    iconKey: 'idcard',
    keywords: ['id', 'card', 'aadhaar', 'pan', 'voter', 'front', 'back', 'a4', 'pdf'],
  },
  {
    id: 'tool_compress_pdf',
    kind: 'compress_pdf',
    section: 'pdf',
    title: 'Reduce PDF',
    subtitle: 'Reduce PDF size to any custom KB or MB',
    badge: 'KB/MB',
    iconKey: 'pdf_compress',
    keywords: [
      'reduce',
      'reduce pdf',
      'reduce size',
      'compress',
      'compress pdf',
      'pdf',
      'size',
      'kb',
      'mb',
      'custom',
      'shrink',
      'small',
      'smaller',
    ],
  },
  {
    id: 'tool_pdf_to_jpg',
    kind: 'pdf_to_jpg',
    section: 'pdf',
    title: 'PDF to Image',
    subtitle: 'Save PDF pages as JPG, PNG or WebP images',
    badge: 'IMG',
    iconKey: 'pdf_jpg',
    keywords: ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'image', 'convert', 'export'],
  },
  {
    id: 'tool_watermark_pdf',
    kind: 'watermark_pdf',
    section: 'pdf',
    title: 'Add Text Mark',
    subtitle: 'Put light text like "COPY" across every page',
    badge: 'STAMP',
    iconKey: 'watermark',
    keywords: ['watermark', 'stamp', 'text', 'mark', 'confidential', 'copy', 'draft', 'pdf'],
  },
  {
    id: 'tool_rotate_pdf',
    kind: 'rotate_pdf',
    section: 'pdf',
    title: 'Turn Pages',
    subtitle: 'Fix sideways or upside-down PDF pages',
    badge: '90°',
    iconKey: 'rotate',
    keywords: ['rotate', 'turn', 'flip', 'orientation', 'landscape', 'portrait', 'pdf'],
  },
  {
    id: 'tool_page_numbers',
    kind: 'page_numbers',
    section: 'pdf',
    title: 'Page Numbers',
    subtitle: 'Add clear numbers like 1 / 5 to every page',
    badge: '1/N',
    iconKey: 'pagenum',
    keywords: ['page', 'number', 'numbering', 'footer', 'header', 'pdf'],
  },
  {
    id: 'tool_crop_pdf',
    kind: 'crop_pdf',
    section: 'pdf',
    title: 'Trim Margins',
    subtitle: 'Cut extra white space around PDF pages',
    badge: 'TRIM',
    iconKey: 'crop',
    keywords: ['crop', 'trim', 'margin', 'cut', 'edge', 'reduce', 'reduce size', 'pdf'],
  },
  {
    id: 'tool_organize_pdf',
    kind: 'organize_pdf',
    section: 'pdf',
    title: 'Reorder Pages',
    subtitle: 'Change order, remove or repeat PDF pages',
    badge: 'SORT',
    iconKey: 'organize',
    keywords: ['organize', 'reorder', 'sort', 'arrange', 'delete', 'duplicate', 'pdf'],
  },
];

export const ALL_TOOLS: readonly ToolDefinition[] = [
  ...PDF_TOOLS,
  ...IMAGE_TOOLS,
  ...PRESET_TOOLS,
];

const DEFAULT_SECTION_META: Record<ToolSection, { title: string; subtitle: string }> = {
  pdf: {
    title: 'PDF Tools',
    subtitle: 'Join, reduce, split & edit PDFs on your phone',
  },
  image: {
    title: 'Photo & Image Tools',
    subtitle: 'Reduce size, resize, change type & join photos',
  },
  presets: {
    title: 'Exam Photo & Sign Sizes',
    subtitle: 'One-tap ready sizes for popular exam forms',
  },
};

export function localizeTool(tool: ToolDefinition, t?: TranslationSchema): ToolDefinition {
  if (!t) {
    return tool;
  }
  if (tool.kind === 'preset' && tool.preset) {
    const localized = t.presets[tool.preset.id];
    if (!localized) {
      return tool;
    }
    return {
      ...tool,
      title: localized.name,
      preset: {
        ...tool.preset,
        name: localized.name,
        authority: localized.authority,
      },
    };
  }
  switch (tool.kind) {
    case 'compress_kb':
      return {
        ...tool,
        title: t.toolItems.compressKbTitle,
        subtitle: t.toolItems.compressKbSubtitle,
      };
    case 'resize':
      return {
        ...tool,
        title: t.toolItems.resizeTitle,
        subtitle: t.toolItems.resizeSubtitle,
      };
    case 'convert':
      return {
        ...tool,
        title: t.toolItems.convertTitle,
        subtitle: t.toolItems.convertSubtitle,
      };
    case 'img_to_pdf':
      return {
        ...tool,
        title: t.toolItems.imgToPdfTitle,
        subtitle: t.toolItems.imgToPdfSubtitle,
      };
    case 'merge_pdf':
      return {
        ...tool,
        title: t.toolItems.mergePdfTitle,
        subtitle: t.toolItems.mergePdfSubtitle,
      };
    case 'split_pdf':
      return {
        ...tool,
        title: t.toolItems.splitPdfTitle,
        subtitle: t.toolItems.splitPdfSubtitle,
      };
    case 'id_card_a4':
      return {
        ...tool,
        title: t.toolItems.idCardTitle,
        subtitle: t.toolItems.idCardSubtitle,
      };
    case 'compress_pdf':
      return {
        ...tool,
        title: t.toolItems.compressPdfTitle,
        subtitle: t.toolItems.compressPdfSubtitle,
      };
    case 'pdf_to_jpg':
      return {
        ...tool,
        title: t.toolItems.pdfToJpgTitle,
        subtitle: t.toolItems.pdfToJpgSubtitle,
      };
    case 'watermark_pdf':
      return {
        ...tool,
        title: t.toolItems.watermarkPdfTitle,
        subtitle: t.toolItems.watermarkPdfSubtitle,
      };
    case 'rotate_pdf':
      return {
        ...tool,
        title: t.toolItems.rotatePdfTitle,
        subtitle: t.toolItems.rotatePdfSubtitle,
      };
    case 'page_numbers':
      return {
        ...tool,
        title: t.toolItems.pageNumbersTitle,
        subtitle: t.toolItems.pageNumbersSubtitle,
      };
    case 'crop_pdf':
      return {
        ...tool,
        title: t.toolItems.cropPdfTitle,
        subtitle: t.toolItems.cropPdfSubtitle,
      };
    case 'organize_pdf':
      return {
        ...tool,
        title: t.toolItems.organizePdfTitle,
        subtitle: t.toolItems.organizePdfSubtitle,
      };
    case 'long_image':
      return {
        ...tool,
        title: t.toolItems.longImageTitle,
        subtitle: t.toolItems.longImageSubtitle,
      };
    case 'batch_convert':
      return {
        ...tool,
        title: t.toolItems.batchConvertTitle,
        subtitle: t.toolItems.batchConvertSubtitle,
      };
    default:
      return tool;
  }
}

function presetToTool(preset: ExamPreset): ToolDefinition {
  return {
    id: `preset_${preset.id}`,
    kind: 'preset',
    section: 'presets',
    title: preset.name,
    subtitle: `${preset.minKB}–${preset.maxKB} KB · ${preset.widthPx}×${preset.heightPx} px`,
    badge: preset.isCustom ? 'CUSTOM' : preset.requiresStamp ? 'DOP' : preset.format,
    iconKey: presetIconKey(preset),
    preset,
    keywords: [
      preset.name.toLowerCase(),
      preset.shortName.toLowerCase(),
      preset.authority.toLowerCase(),
      preset.category,
      'reduce',
      'reduce size',
      'kb',
      ...preset.tags,
    ],
  };
}

export function buildToolListRows(
  query: string,
  sectionFilter: ToolSection | 'all' = 'all',
  t?: TranslationSchema,
  customPresets: readonly ExamPreset[] = [],
): ToolListRow[] {
  const q = query.trim().toLowerCase();
  const rows: ToolListRow[] = [];
  const sections: ToolSection[] =
    sectionFilter === 'all' ? ['pdf', 'image', 'presets'] : [sectionFilter];

  const sectionMeta: Record<ToolSection, { title: string; subtitle: string }> = t
    ? {
        pdf: {
          title: t.toolsScreen.sectionPdfTitle,
          subtitle: t.toolsScreen.sectionPdfSubtitle,
        },
        image: {
          title: t.toolsScreen.sectionImageTitle,
          subtitle: t.toolsScreen.sectionImageSubtitle,
        },
        presets: {
          title: t.toolsScreen.sectionPresetsTitle,
          subtitle: t.toolsScreen.sectionPresetsSubtitle,
        },
      }
    : DEFAULT_SECTION_META;

  const customTools = customPresets.map(p => presetToTool({ ...p, isCustom: true }));

  for (const section of sections) {
    const sourceTools =
      section === 'presets'
        ? [...customTools, ...PRESET_TOOLS]
        : section === 'pdf'
          ? PDF_TOOLS
          : IMAGE_TOOLS;

    const items = sourceTools
      .filter(rawTool => {
        if (!q) {
          return true;
        }
        const localized = localizeTool(rawTool, t);
        return (
          rawTool.title.toLowerCase().includes(q) ||
          rawTool.subtitle.toLowerCase().includes(q) ||
          localized.title.toLowerCase().includes(q) ||
          localized.subtitle.toLowerCase().includes(q) ||
          rawTool.keywords.some(k => k.includes(q))
        );
      })
      .map(tool => localizeTool(tool, t));

    if (items.length === 0) {
      continue;
    }

    rows.push({
      type: 'header',
      id: `section_${section}`,
      title: sectionMeta[section].title,
      subtitle: sectionMeta[section].subtitle,
      count: items.length,
      section,
    });

    if (section === 'presets') {
      for (const tool of items) {
        rows.push({
          type: 'list_row',
          id: `list_${tool.id}`,
          tool,
        });
      }
    } else {
      for (let i = 0; i < items.length; i += 3) {
        const rowItems = items.slice(i, i + 3);
        rows.push({
          type: 'tile_row',
          id: `row_${rowItems.map(item => item.id).join('_')}`,
          items: rowItems,
        });
      }
    }
  }

  if (rows.length === 0) {
    rows.push({
      type: 'empty',
      id: 'empty_tools',
      message: q
        ? t
          ? formatText(t.toolsScreen.emptySearch, { query: query.trim() })
          : `No presets or tools match "${query.trim()}".`
        : t
          ? t.toolsScreen.emptySection
          : 'No tools available in this section.',
    });
  }

  return rows;
}
