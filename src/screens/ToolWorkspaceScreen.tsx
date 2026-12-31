import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  DeviceEventEmitter,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { pick, types as docTypes, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import FastImage from 'react-native-fast-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackIcon, CameraIcon, FolderIcon, ShieldOfflineIcon } from '../components/Icons';
import { APP_NAME } from '../config/appConfig';
import { useApp } from '../hooks/useApp';
import { formatText, type TranslationSchema } from '../i18n';
import { FileExport, ImageEngine, PdfEngine } from '../native/ToolKliqNative';
import type { ImageEnhanceMode, ImageOutputFormat, ThemeTokens, ToolDefinition } from '../types';
import {
  cmToPx,
  formatKB,
  formatTodayDOP,
  generateOutputFileName,
  getExtensionForFormat,
  isWithinPresetRange,
  parseOrderedPageIndices,
  parsePageIndices,
} from '../utils/formatters';
import { useDebounce } from '../utils/useDebounce';

interface SelectedFile {
  id: string;
  uri: string;
  name: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  pageCount?: number;
}

interface FileRowProps {
  file: SelectedFile;
  theme: ThemeTokens;
  t: TranslationSchema;
  onRemove: (id: string) => void;
  isImage: boolean;
}

const SelectedFileRow = React.memo<FileRowProps>(({ file, theme, t, onRemove, isImage }) => {
  const handleRemove = useCallback(() => onRemove(file.id), [file.id, onRemove]);

  return (
    <View
      style={[
        styles.fileRow,
        { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
      ]}>
      {isImage ? (
        <FastImage
          source={{ uri: file.uri, cache: FastImage.cacheControl.immutable }}
          style={styles.fileThumb}
          objectFit="cover"
        />
      ) : (
        <View style={[styles.filePdfBadge, { backgroundColor: theme.colors.primarySoft }]}>
          <Text style={[styles.filePdfText, { color: theme.colors.accent }]}>
            {t.common.pdf}
          </Text>
        </View>
      )}
      <View style={styles.fileMeta}>
        <Text style={[styles.fileName, { color: theme.colors.text }]} numberOfLines={1}>
          {file.name}
        </Text>
        <Text style={[styles.fileSub, { color: theme.colors.textMuted }]}>
          {file.sizeBytes > 0 ? formatKB(file.sizeBytes) : t.workspace.readyLabel}
          {file.width && file.height ? ` · ${file.width}×${file.height} px` : ''}
          {file.pageCount
            ? ` · ${file.pageCount} ${
                file.pageCount === 1 ? t.workspace.pageSingular : t.workspace.pagePlural
              }`
            : ''}
        </Text>
      </View>
      <Pressable onPress={handleRemove} hitSlop={10}>
        <Text style={[styles.removeText, { color: theme.colors.danger }]}>
          {t.common.remove}
        </Text>
      </Pressable>
    </View>
  );
});

const fileKeyExtractor = (item: SelectedFile): string => item.id;

interface PdfThumbItem {
  pageIndex: number;
  pageNumber: number;
  uri: string;
}

const pdfThumbKeyExtractor = (item: PdfThumbItem): string => `pt_${item.pageIndex}`;

interface PdfThumbTileProps {
  item: PdfThumbItem;
  theme: ThemeTokens;
  onSelectPage: (pageNumber: number) => void;
}

const PdfThumbTile = React.memo<PdfThumbTileProps>(({ item, theme, onSelectPage }) => {
  const handlePress = useCallback(() => onSelectPage(item.pageNumber), [item.pageNumber, onSelectPage]);
  return (
    <Pressable
      onPress={handlePress}
      style={[
        styles.thumbTile,
        {
          backgroundColor: theme.colors.surfaceMuted,
          borderColor: theme.colors.border,
        },
      ]}>
      <FastImage
        source={{ uri: item.uri, cache: FastImage.cacheControl.immutable }}
        style={styles.thumbTileImg}
        objectFit="cover"
      />
      <Text style={[styles.thumbNum, { color: theme.colors.text }]}>
        {item.pageNumber}
      </Text>
    </Pressable>
  );
});

const FORMAT_OPTIONS: readonly ImageOutputFormat[] = ['JPEG', 'PNG', 'WEBP', 'BMP', 'ICO'];
const MULTI_FORMAT_OPTIONS: readonly ImageOutputFormat[] = ['JPEG', 'PNG', 'WEBP'];

const ENHANCE_OPTIONS: ReadonlyArray<{ key: ImageEnhanceMode; label: string }> = [
  { key: 'none', label: 'Normal' },
  { key: 'auto', label: 'Auto' },
  { key: 'clarity', label: 'Clear Text' },
  { key: 'bw', label: 'Black & White' },
  { key: 'vivid', label: 'Bright' },
];

const QUALITY_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: 'Auto Fit' },
  { value: 65, label: 'Small' },
  { value: 80, label: 'Good' },
  { value: 92, label: 'High' },
  { value: 100, label: 'Best' },
];

interface ToolWorkspaceScreenProps {
  tool: ToolDefinition;
}

export const ToolWorkspaceScreen: React.FC<ToolWorkspaceScreenProps> = React.memo(({ tool }) => {
  const insets = useSafeAreaInsets();
  const { theme, closeTool, addHistoryItem, openResultSheet, showToast, settings, t } = useApp();
  const preset = tool.preset;

  const isMultiImage = tool.kind === 'img_to_pdf';
  const isLongImage = tool.kind === 'long_image';
  const isBatchConvert = tool.kind === 'batch_convert';
  const isMultiPdf = tool.kind === 'merge_pdf';
  const isSplitPdf = tool.kind === 'split_pdf';
  const isCompressPdf = tool.kind === 'compress_pdf';
  const isPdfToJpg = tool.kind === 'pdf_to_jpg';
  const isWatermarkPdf = tool.kind === 'watermark_pdf';
  const isRotatePdf = tool.kind === 'rotate_pdf';
  const isPageNumbers = tool.kind === 'page_numbers';
  const isCropPdf = tool.kind === 'crop_pdf';
  const isOrganizePdf = tool.kind === 'organize_pdf';
  const isSinglePdf =
    isSplitPdf ||
    isCompressPdf ||
    isPdfToJpg ||
    isWatermarkPdf ||
    isRotatePdf ||
    isPageNumbers ||
    isCropPdf ||
    isOrganizePdf;
  const isIdCard = tool.kind === 'id_card_a4';

  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [frontId, setFrontId] = useState<SelectedFile | null>(null);
  const [backId, setBackId] = useState<SelectedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; percent: number } | null>(null);
  const [customOutputName, setCustomOutputName] = useState('');
  const [preserveAlpha, setPreserveAlpha] = useState(true);
  const [stitchDirection, setStitchDirection] = useState<'vertical' | 'horizontal'>('vertical');
  const [stitchGap, setStitchGap] = useState<number>(0);
  const [pdfDpi, setPdfDpi] = useState<number>(150);
  const [pdfGrayscale, setPdfGrayscale] = useState(false);
  const [pdfThumbs, setPdfThumbs] = useState<PdfThumbItem[]>([]);
  const [multiShotCamera, setMultiShotCamera] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [format, setFormat] = useState<ImageOutputFormat>(preset?.format ?? 'JPEG');
  const [enhance, setEnhance] = useState<ImageEnhanceMode>('none');
  const [qualityOverride, setQualityOverride] = useState<number>(0);
  const [minKBInput, setMinKBInput] = useState(preset ? String(preset.minKB) : '20');
  const [maxKBInput, setMaxKBInput] = useState(preset ? String(preset.maxKB) : '50');
  const [unit, setUnit] = useState<'px' | 'cm'>('px');
  const [widthInput, setWidthInput] = useState(preset ? String(preset.widthPx) : '400');
  const [heightInput, setHeightInput] = useState(preset ? String(preset.heightPx) : '460');
  const [cropToExact, setCropToExact] = useState(true);

  const [enableStamp, setEnableStamp] = useState(Boolean(preset?.requiresStamp));
  const [stampName, setStampName] = useState('');
  const [stampDate, setStampDate] = useState(formatTodayDOP());

  const [pagesInput, setPagesInput] = useState('1');

  // Extra offline PDF tool controls
  const [compressLevel, setCompressLevel] = useState<'high' | 'balanced' | 'low' | 'custom'>('balanced');
  const [pdfTargetValue, setPdfTargetValue] = useState('200');
  const [pdfTargetUnit, setPdfTargetUnit] = useState<'KB' | 'MB'>('KB');
  const [pdfImgFormat, setPdfImgFormat] = useState<'JPEG' | 'PNG' | 'WEBP'>('JPEG');

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      'ToolKliqProgress',
      (evt: { current: number; total: number; percent: number }) => {
        setProgress({
          current: evt.current,
          total: evt.total,
          percent: evt.percent,
        });
      },
    );
    return () => sub.remove();
  }, []);

  const handleCancelJob = useCallback(() => {
    PdfEngine.cancelCurrentJob();
    ImageEngine.cancelCurrentJob();
    showToast('Stopping...', 'info');
  }, [showToast]);
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkPos, setWatermarkPos] = useState<'diagonal' | 'center' | 'bottom'>('diagonal');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.25);
  const [rotateDeg, setRotateDeg] = useState<90 | 180 | 270>(90);
  const [pageNumPos, setPageNumPos] = useState<
    'bottom_center' | 'bottom_right' | 'top_center' | 'top_right'
  >('bottom_center');
  const [pageNumFormat, setPageNumFormat] = useState<'x_of_y' | 'number'>('x_of_y');
  const [cropMarginPct, setCropMarginPct] = useState(10);

  const debouncedMinKB = useDebounce(minKBInput, 280);
  const debouncedMaxKB = useDebounce(maxKBInput, 280);
  const debouncedWidth = useDebounce(widthInput, 280);
  const debouncedHeight = useDebounce(heightInput, 280);

  const computedDims = useMemo(() => {
    const rawW = parseFloat(debouncedWidth) || 0;
    const rawH = parseFloat(debouncedHeight) || 0;
    if (unit === 'cm') {
      return {
        w: cmToPx(rawW, settings.defaultDpi),
        h: cmToPx(rawH, settings.defaultDpi),
      };
    }
    return { w: Math.round(rawW), h: Math.round(rawH) };
  }, [debouncedHeight, debouncedWidth, settings.defaultDpi, unit]);

  useEffect(() => {
    if (preset) {
      setFormat(preset.format);
      setMinKBInput(String(preset.minKB));
      setMaxKBInput(String(preset.maxKB));
      setWidthInput(String(preset.widthPx));
      setHeightInput(String(preset.heightPx));
      setEnableStamp(Boolean(preset.requiresStamp));
      setUnit('px');
    }
  }, [preset]);

  const enrichFile = useCallback(
    async (uri: string, name: string, size: number, isPdf: boolean): Promise<SelectedFile> => {
      const base: SelectedFile = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        uri,
        name: name || (isPdf ? 'document.pdf' : 'image.jpg'),
        sizeBytes: size || 0,
      };
      try {
        if (isPdf && PdfEngine.isAvailable()) {
          const count = await PdfEngine.getPdfPageCount(uri);
          base.pageCount = count;
        } else if (!isPdf && ImageEngine.isAvailable()) {
          const meta = await ImageEngine.getImageMetadata(uri);
          base.sizeBytes = meta.bytes || base.sizeBytes;
          base.width = meta.width;
          base.height = meta.height;
        }
      } catch {
        // Keep picked metadata if native probe fails.
      }
      return base;
    },
    [],
  );

  const pickFiles = useCallback(
    async (slot?: 'front' | 'back') => {
      try {
        const wantPdf = isMultiPdf || isSinglePdf;
        const allowMulti = isMultiImage || isMultiPdf || isLongImage || isBatchConvert;
        const picked = await pick({
          type: wantPdf ? [docTypes.pdf] : [docTypes.images],
          allowMultiSelection: allowMulti,
        });
        if (!picked || picked.length === 0) {
          return;
        }
        if (isIdCard && slot) {
          const item = picked[0];
          const enriched = await enrichFile(item.uri, item.name ?? 'id_card.jpg', item.size ?? 0, false);
          if (slot === 'front') {
            setFrontId(enriched);
          } else {
            setBackId(enriched);
          }
          return;
        }
        const enrichedList = await Promise.all(
          picked.map(item =>
            enrichFile(
              item.uri,
              item.name ?? (wantPdf ? 'document.pdf' : 'photo.jpg'),
              item.size ?? 0,
              wantPdf,
            ),
          ),
        );
        if (allowMulti) {
          setFiles(prev => [...prev, ...enrichedList]);
        } else {
          setFiles(enrichedList.slice(0, 1));
        }
        if (isSinglePdf && enrichedList[0]) {
          if (enrichedList[0].pageCount) {
            setPagesInput(enrichedList[0].pageCount > 1 ? `1-${enrichedList[0].pageCount}` : '1');
          }
          if ((isSplitPdf || isOrganizePdf || isPdfToJpg) && PdfEngine.isAvailable()) {
            PdfEngine.renderPdfThumbnails(enrichedList[0].uri, 20)
              .then(res => setPdfThumbs(res.thumbnails))
              .catch(() => setPdfThumbs([]));
          }
        }
      } catch (err) {
        if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) {
          return;
        }
        const msg = err instanceof Error ? err.message : t.workspace.errPickFailed;
        showToast(msg, 'error');
      }
    },
    [
      enrichFile,
      isBatchConvert,
      isIdCard,
      isLongImage,
      isMultiImage,
      isMultiPdf,
      isOrganizePdf,
      isPdfToJpg,
      isSinglePdf,
      isSplitPdf,
      showToast,
      t.workspace.errPickFailed,
    ],
  );

  const captureFromCamera = useCallback(
    async (slot?: 'front' | 'back') => {
      if (!FileExport.isAvailable()) {
        showToast('Camera capture is currently available on Android only.', 'info');
        return;
      }
      const wantPdf = isMultiPdf || isSinglePdf;
      const allowMulti = isMultiImage || isMultiPdf || isLongImage || isBatchConvert;

      if (isIdCard && slot) {
        try {
          const captured = await FileExport.capturePhoto();
          if (!captured?.uri) {
            return;
          }
          const enriched = await enrichFile(
            captured.uri,
            captured.name || `id_${slot}.jpg`,
            captured.size || 0,
            false,
          );
          if (slot === 'front') {
            setFrontId(enriched);
          } else {
            setBackId(enriched);
          }
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          if (code !== 'CAMERA_CANCELLED') {
            const msg = err instanceof Error ? err.message : 'Could not open camera.';
            showToast(msg, 'error');
          }
        }
        return;
      }

      if (wantPdf && !PdfEngine.isAvailable()) {
        showToast('PDF engine is not available on this device.', 'error');
        return;
      }

      // On multi-item tools, Multi-Shot keeps reopening the system camera until the user presses Back/Cancel.
      const keepLooping = allowMulti && multiShotCamera;
      let addedCount = 0;

      while (isMountedRef.current) {
        let captured: { uri: string; path: string; name: string; mimeType: string; size: number };
        try {
          captured = await FileExport.capturePhoto();
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          if (code !== 'CAMERA_CANCELLED') {
            const msg = err instanceof Error ? err.message : 'Could not open camera.';
            showToast(msg, 'error');
          }
          break;
        }

        if (!captured?.uri || !isMountedRef.current) {
          break;
        }

        try {
          if (wantPdf) {
            const stamp = `${new Date()
              .toISOString()
              .replace(/[-:T]/g, '')
              .slice(0, 14)}_${addedCount + 1}`;
            const scanName = `ToolKliq_Scan_${stamp}.pdf`;
            const pdfRes = await PdfEngine.imagesToPdf([captured.uri], scanName);
            const enrichedPdf = await enrichFile(
              pdfRes.outputUri || pdfRes.outputPath,
              pdfRes.fileName || scanName,
              pdfRes.outputBytes || 0,
              true,
            );
            if (allowMulti) {
              setFiles(prev => [...prev, enrichedPdf]);
            } else {
              setFiles([enrichedPdf]);
            }
            if (isSinglePdf) {
              const count = enrichedPdf.pageCount || 1;
              setPagesInput(count > 1 ? `1-${count}` : '1');
              if ((isSplitPdf || isOrganizePdf || isPdfToJpg) && PdfEngine.isAvailable()) {
                PdfEngine.renderPdfThumbnails(enrichedPdf.uri, 20)
                  .then(res => setPdfThumbs(res.thumbnails))
                  .catch(() => setPdfThumbs([]));
              }
            }
          } else {
            const enriched = await enrichFile(
              captured.uri,
              captured.name || 'camera_photo.jpg',
              captured.size || 0,
              false,
            );
            if (allowMulti) {
              setFiles(prev => [...prev, enriched]);
            } else {
              setFiles([enriched]);
            }
          }
          addedCount += 1;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not add captured photo.';
          showToast(msg, 'error');
          break;
        }

        if (!keepLooping) {
          break;
        }
        // Brief pause lets the previous camera Activity finish closing cleanly before reopening.
        await new Promise<void>(resolve => setTimeout(resolve, 220));
      }

      if (addedCount > 0 && isMountedRef.current) {
        if (wantPdf) {
          showToast(
            addedCount === 1
              ? 'Photo scanned to PDF.'
              : `${addedCount} photos scanned to PDF.`,
            'success',
          );
        } else if (keepLooping) {
          showToast(`${addedCount} photo${addedCount === 1 ? '' : 's'} added from camera.`, 'success');
        }
      }
    },
    [
      enrichFile,
      isBatchConvert,
      isIdCard,
      isLongImage,
      isMultiImage,
      isMultiPdf,
      isOrganizePdf,
      isPdfToJpg,
      isSinglePdf,
      isSplitPdf,
      multiShotCamera,
      showToast,
    ],
  );

  const removeFile = useCallback((id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  }, []);

  const handleSelectPdfThumbPage = useCallback((pageNumber: number) => {
    setPagesInput(prev =>
      prev.trim() ? `${prev.trim()}, ${pageNumber}` : String(pageNumber),
    );
  }, []);

  const renderPdfThumb = useCallback<ListRenderItem<PdfThumbItem>>(
    ({ item }) => (
      <PdfThumbTile item={item} theme={theme} onSelectPage={handleSelectPdfThumbPage} />
    ),
    [handleSelectPdfThumbPage, theme],
  );

  const renderSelectedFile = useCallback<ListRenderItem<SelectedFile>>(
    ({ item }) => (
      <SelectedFileRow
        file={item}
        theme={theme}
        t={t}
        onRemove={removeFile}
        isImage={!(isMultiPdf || isSinglePdf)}
      />
    ),
    [isMultiPdf, isSinglePdf, removeFile, t, theme],
  );

  const handleProcess = useCallback(async () => {
    if (busy) {
      return;
    }

    const customPrefix = customOutputName
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '_')
      .slice(0, 64);
    const makeOutName = (fallbackPrefix: string, ext: string): string =>
      generateOutputFileName(customPrefix || fallbackPrefix, ext);

    try {
      setBusy(true);
      setProgress(null);

      if (isIdCard) {
        if (!frontId || !backId) {
          showToast(t.workspace.errPickBothSides, 'error');
          return;
        }
        const outName = makeOutName('idcard_a4', 'pdf');
        const res = await PdfEngine.idCardToA4(frontId.uri, backId.uri, outName);
        const previewUri = await PdfEngine.renderPdfPreview(res.outputPath, 0).catch(() => '');
        const id = `hist_${Date.now()}`;
        const historyItem = {
          id,
          fileName: res.fileName,
          fileKind: 'pdf' as const,
          mimeType: 'application/pdf',
          sourceUri: frontId.uri,
          outputPath: res.outputPath,
          previewUri,
          originalBytes: res.originalBytes,
          outputBytes: res.outputBytes,
          pageCount: res.pageCount,
          format: 'PDF',
          toolTitle: tool.title,
          createdAt: Date.now(),
        };
        addHistoryItem(historyItem);
        openResultSheet({ ...historyItem, originalUri: frontId.uri });
        return;
      }

      if (isMultiImage) {
        if (files.length === 0) {
          showToast(t.workspace.errPickOneImage, 'error');
          return;
        }
        const outName = makeOutName('images_to_pdf', 'pdf');
        const res = await PdfEngine.imagesToPdf(
          files.map(f => f.uri),
          outName,
        );
        const previewUri = await PdfEngine.renderPdfPreview(res.outputPath, 0).catch(() => '');
        const id = `hist_${Date.now()}`;
        const historyItem = {
          id,
          fileName: res.fileName,
          fileKind: 'pdf' as const,
          mimeType: 'application/pdf',
          sourceUri: files[0].uri,
          outputPath: res.outputPath,
          previewUri,
          originalBytes: res.originalBytes,
          outputBytes: res.outputBytes,
          pageCount: res.pageCount,
          format: 'PDF',
          toolTitle: tool.title,
          createdAt: Date.now(),
        };
        addHistoryItem(historyItem);
        openResultSheet({ ...historyItem, originalUri: files[0].uri });
        return;
      }

      if (isMultiPdf) {
        if (files.length < 2) {
          showToast(t.workspace.errPickTwoPdfs, 'error');
          return;
        }
        const outName = makeOutName('merged_pdf', 'pdf');
        const res = await PdfEngine.mergePdfs(
          files.map(f => f.uri),
          outName,
        );
        const previewUri = await PdfEngine.renderPdfPreview(res.outputPath, 0).catch(() => '');
        const id = `hist_${Date.now()}`;
        const historyItem = {
          id,
          fileName: res.fileName,
          fileKind: 'pdf' as const,
          mimeType: 'application/pdf',
          sourceUri: files[0].uri,
          outputPath: res.outputPath,
          previewUri,
          originalBytes: res.originalBytes,
          outputBytes: res.outputBytes,
          pageCount: res.pageCount,
          format: 'PDF',
          toolTitle: tool.title,
          createdAt: Date.now(),
        };
        addHistoryItem(historyItem);
        openResultSheet({ ...historyItem, originalUri: files[0].uri });
        return;
      }

      if (isLongImage) {
        if (files.length < 2) {
          showToast('Please choose at least 2 photos to join.', 'error');
          return;
        }
        const safeFmt = format === 'PNG' || format === 'WEBP' ? format : 'JPEG';
        const outName = makeOutName('long_image', getExtensionForFormat(safeFmt));
        const res = await ImageEngine.stitchImages(
          files.map(f => f.uri),
          {
            direction: stitchDirection,
            gapPx: stitchGap,
            outputFormat: safeFmt,
            quality: qualityOverride > 0 ? qualityOverride : 88,
            outputFileName: outName,
          },
        );
        const id = `hist_${Date.now()}`;
        const historyItem = {
          id,
          fileName: res.fileName,
          fileKind: 'image' as const,
          mimeType: res.mimeType,
          sourceUri: files[0].uri,
          outputPath: res.outputPath,
          previewUri: res.outputUri,
          originalBytes: res.originalBytes,
          outputBytes: res.outputBytes,
          widthPx: res.width,
          heightPx: res.height,
          format: res.format,
          toolTitle: tool.title,
          createdAt: Date.now(),
        };
        addHistoryItem(historyItem);
        openResultSheet({ ...historyItem, originalUri: files[0].uri, qualityUsed: res.qualityUsed });
        return;
      }

      if (isBatchConvert) {
        if (files.length === 0) {
          showToast('Please choose at least 1 photo first.', 'error');
          return;
        }
        const safeFmt = format === 'PNG' || format === 'WEBP' ? format : 'JPEG';
        const res = await ImageEngine.batchProcessImages(
          files.map(f => f.uri),
          {
            outputFormat: safeFmt,
            enhance,
            quality: qualityOverride > 0 ? qualityOverride : 85,
            preserveAlpha,
            filePrefix: customPrefix || `${APP_NAME}_Batch`,
          },
        );
        const id = `hist_${Date.now()}`;
        const historyItem = {
          id,
          fileName: res.firstFileName,
          fileKind: 'image' as const,
          mimeType: res.mimeType,
          sourceUri: files[0].uri,
          outputPath: res.firstOutputPath,
          previewUri: res.firstOutputUri,
          originalBytes: res.originalBytes,
          outputBytes: res.totalOutputBytes,
          widthPx: res.width,
          heightPx: res.height,
          pageCount: res.count,
          format: res.format,
          toolTitle: tool.title,
          createdAt: Date.now(),
        };
        addHistoryItem(historyItem);
        openResultSheet({
          ...historyItem,
          originalUri: files[0].uri,
          outputPaths: res.outputPaths,
          outputFileNames: res.fileNames,
        });
        return;
      }

      if (isSinglePdf) {
        if (files.length === 0) {
          showToast(t.workspace.errPickOnePdf, 'error');
          return;
        }
        const sourcePdf = files[0];

        if (isPdfToJpg) {
          const parsedIndices = parsePageIndices(pagesInput, sourcePdf.pageCount);
          const res = await PdfEngine.pdfToImages(sourcePdf.uri, {
            format: pdfImgFormat,
            pageIndices: parsedIndices.length > 0 ? parsedIndices : undefined,
            dpi: pdfDpi,
            quality: qualityOverride > 0 ? qualityOverride : 90,
            grayscale: pdfGrayscale,
            filePrefix: customPrefix || APP_NAME,
          });
          const id = `hist_${Date.now()}`;
          const historyItem = {
            id,
            fileName: res.firstFileName,
            fileKind: 'image' as const,
            mimeType: res.mimeType,
            sourceUri: sourcePdf.uri,
            outputPath: res.firstOutputPath,
            previewUri: res.firstOutputUri,
            originalBytes: res.originalBytes,
            outputBytes: res.totalOutputBytes,
            widthPx: res.width,
            heightPx: res.height,
            pageCount: res.pageCount,
            format: res.format,
            toolTitle: tool.title,
            createdAt: Date.now(),
          };
          addHistoryItem(historyItem);
          openResultSheet({
            ...historyItem,
            originalUri: res.firstOutputUri,
            outputPaths: res.outputPaths,
            outputFileNames: res.fileNames,
          });
          if (res.pageCount > 1) {
            showToast(`Saved ${res.pageCount} pages as images`, 'success');
          }
          return;
        }

        let res;
        let pdfMaxKB: number | undefined;
        if (isSplitPdf) {
          const indices = parsePageIndices(pagesInput, sourcePdf.pageCount);
          if (indices.length === 0) {
            showToast(t.workspace.errInvalidPages, 'error');
            return;
          }
          res = await PdfEngine.splitPdf(
            sourcePdf.uri,
            indices,
            makeOutName('split_pdf', 'pdf'),
          );
        } else if (isOrganizePdf) {
          const ordered = parseOrderedPageIndices(pagesInput, sourcePdf.pageCount);
          if (ordered.length === 0) {
            showToast(t.workspace.errInvalidPages, 'error');
            return;
          }
          res = await PdfEngine.organizePdf(
            sourcePdf.uri,
            ordered,
            makeOutName('organized_pdf', 'pdf'),
          );
        } else if (isCompressPdf) {
          let outPrefix = 'reduce_pdf_balanced';
          if (compressLevel === 'custom') {
            const normalized = pdfTargetValue.trim().replace(',', '.');
            const rawNum = parseFloat(normalized);
            if (!Number.isFinite(rawNum) || rawNum <= 0) {
              showToast('Please enter a valid target size (5 KB or more, like 50 KB or 1.5 MB).', 'error');
              return;
            }
            pdfMaxKB = pdfTargetUnit === 'MB' ? rawNum * 1024 : rawNum;
            if (pdfMaxKB < 5) {
              showToast('Please enter a target size of at least 5 KB.', 'error');
              return;
            }
            const labelNum = normalized.replace(/[^0-9.]/g, '').replace('.', '_');
            outPrefix = `reduce_pdf_${labelNum}${pdfTargetUnit.toLowerCase()}`;
          } else if (compressLevel === 'high') {
            outPrefix = 'reduce_pdf_smallest';
          } else if (compressLevel === 'low') {
            outPrefix = 'reduce_pdf_best_quality';
          }
          res = await PdfEngine.compressPdf(
            sourcePdf.uri,
            compressLevel === 'custom' ? 'balanced' : compressLevel,
            makeOutName(outPrefix, 'pdf'),
            pdfMaxKB,
          );
          if (pdfMaxKB && res.targetMet === false) {
            showToast(
              `Smallest possible PDF is ${formatKB(res.outputBytes)} (limit was ${formatKB(Math.round(pdfMaxKB * 1024))}).`,
              'info',
            );
          }
        } else if (isWatermarkPdf) {
          res = await PdfEngine.watermarkPdf(sourcePdf.uri, {
            text: watermarkText.trim() || 'CONFIDENTIAL',
            opacity: watermarkOpacity,
            position: watermarkPos,
            outputFileName: makeOutName('watermarked_pdf', 'pdf'),
          });
        } else if (isRotatePdf) {
          res = await PdfEngine.rotatePdf(
            sourcePdf.uri,
            rotateDeg,
            makeOutName('rotated_pdf', 'pdf'),
          );
        } else if (isPageNumbers) {
          res = await PdfEngine.addPageNumbers(sourcePdf.uri, {
            position: pageNumPos,
            format: pageNumFormat,
            startFrom: 1,
            outputFileName: makeOutName('numbered_pdf', 'pdf'),
          });
        } else {
          res = await PdfEngine.cropPdf(
            sourcePdf.uri,
            cropMarginPct,
            makeOutName('cropped_pdf', 'pdf'),
          );
        }

        const previewUri = await PdfEngine.renderPdfPreview(res.outputPath, 0).catch(() => '');
        const id = `hist_${Date.now()}`;
        const passedPdfLimit =
          pdfMaxKB !== undefined ? res.outputBytes <= Math.round(pdfMaxKB * 1024) : undefined;
        const historyItem = {
          id,
          fileName: res.fileName,
          fileKind: 'pdf' as const,
          mimeType: 'application/pdf',
          sourceUri: sourcePdf.uri,
          outputPath: res.outputPath,
          previewUri,
          originalBytes: res.originalBytes,
          outputBytes: res.outputBytes,
          pageCount: res.pageCount,
          format: 'PDF',
          toolTitle: tool.title,
          ...(pdfMaxKB !== undefined ? { minKB: 0, maxKB: pdfMaxKB, passedLimit: passedPdfLimit } : {}),
          createdAt: Date.now(),
        };
        addHistoryItem(historyItem);
        openResultSheet({ ...historyItem, originalUri: sourcePdf.uri });
        return;
      }

      if (files.length === 0) {
        showToast(t.workspace.errPickImageFirst, 'error');
        return;
      }
      const source = files[0];
      const minKB =
        tool.kind === 'preset' || tool.kind === 'compress_kb'
          ? Math.max(0, parseFloat(debouncedMinKB) || 0)
          : undefined;
      const maxKB =
        tool.kind === 'preset' || tool.kind === 'compress_kb'
          ? Math.max(0, parseFloat(debouncedMaxKB) || 0)
          : undefined;
      const useDims = tool.kind === 'preset' || tool.kind === 'resize';
      const targetWidth = useDims && computedDims.w > 0 ? computedDims.w : undefined;
      const targetHeight = useDims && computedDims.h > 0 ? computedDims.h : undefined;

      const prefix = preset ? preset.shortName : tool.kind;
      const outName = makeOutName(prefix, getExtensionForFormat(format));

      const res = await ImageEngine.processImage({
        uri: source.uri,
        outputFormat: format,
        targetWidth,
        targetHeight,
        minKB,
        maxKB,
        targetKB: maxKB,
        cropToExact,
        stampName: enableStamp ? stampName.trim() : undefined,
        stampDate: enableStamp ? stampDate.trim() : undefined,
        outputFileName: outName,
        enhance,
        preserveAlpha,
        ...(qualityOverride > 0 ? { quality: qualityOverride } : {}),
      });

      const passedLimit = isWithinPresetRange(res.outputBytes, minKB, maxKB);
      const id = `hist_${Date.now()}`;
      const historyItem = {
        id,
        fileName: res.fileName,
        fileKind: 'image' as const,
        mimeType: res.mimeType,
        sourceUri: source.uri,
        outputPath: res.outputPath,
        previewUri: res.outputUri,
        originalBytes: res.originalBytes || source.sizeBytes,
        outputBytes: res.outputBytes,
        widthPx: res.width,
        heightPx: res.height,
        format: res.format,
        toolTitle: tool.title,
        presetName: preset?.name,
        minKB,
        maxKB,
        passedLimit,
        createdAt: Date.now(),
      };
      addHistoryItem(historyItem);
      openResultSheet({
        ...historyItem,
        originalUri: source.uri,
        qualityUsed: res.qualityUsed,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.workspace.errProcessFailed;
      showToast(msg, 'error');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }, [
    addHistoryItem,
    backId,
    busy,
    compressLevel,
    computedDims.h,
    computedDims.w,
    cropMarginPct,
    cropToExact,
    customOutputName,
    debouncedMaxKB,
    debouncedMinKB,
    enableStamp,
    enhance,
    files,
    format,
    frontId,
    isBatchConvert,
    isCompressPdf,
    isIdCard,
    isLongImage,
    isMultiImage,
    isMultiPdf,
    isOrganizePdf,
    isPageNumbers,
    isPdfToJpg,
    isRotatePdf,
    isSinglePdf,
    isSplitPdf,
    isWatermarkPdf,
    openResultSheet,
    pageNumFormat,
    pageNumPos,
    pagesInput,
    pdfDpi,
    pdfGrayscale,
    pdfImgFormat,
    pdfTargetUnit,
    pdfTargetValue,
    preserveAlpha,
    preset,
    qualityOverride,
    rotateDeg,
    showToast,
    stampDate,
    stampName,
    stitchDirection,
    stitchGap,
    t.workspace,
    tool.kind,
    tool.title,
    watermarkOpacity,
    watermarkPos,
    watermarkText,
  ]);

  const showKbControls = tool.kind === 'preset' || tool.kind === 'compress_kb';
  const showDimControls = tool.kind === 'preset' || tool.kind === 'resize';
  const showFormatControls =
    tool.kind === 'preset' ||
    tool.kind === 'convert' ||
    tool.kind === 'compress_kb' ||
    tool.kind === 'resize' ||
    isBatchConvert ||
    isLongImage;
  const availableFormats = isBatchConvert || isLongImage ? MULTI_FORMAT_OPTIONS : FORMAT_OPTIONS;
  const showEnhanceControls =
    tool.kind === 'preset' ||
    tool.kind === 'convert' ||
    tool.kind === 'compress_kb' ||
    tool.kind === 'resize' ||
    isBatchConvert;
  const showStampControls =
    tool.kind === 'preset' && (preset?.category === 'photo' || preset?.requiresStamp);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background,
          paddingTop: Math.max(10, insets.top),
          paddingBottom: Math.max(12, insets.bottom),
        },
      ]}>
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <Pressable onPress={closeTool} hitSlop={12} style={styles.backBtn}>
          <BackIcon color={theme.colors.text} size={22} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]} numberOfLines={1}>
            {tool.title}
          </Text>
          <Text style={[styles.headerSubtitle, { color: theme.colors.textMuted }]} numberOfLines={1}>
            {preset?.authority ?? tool.subtitle}
          </Text>
        </View>
        <View style={[styles.offlineChip, { backgroundColor: theme.colors.primarySoft }]}>
          <ShieldOfflineIcon color={theme.colors.accent} size={13} />
          <Text style={[styles.offlineChipText, { color: theme.colors.accent }]}>
            {t.common.local}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {preset ? (
          <View
            style={[
              styles.specCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary },
            ]}>
            <Text style={[styles.specLabel, { color: theme.colors.accent }]}>
              {t.workspace.portalSpec}
            </Text>
            <View style={styles.specRow}>
              <View style={styles.specCol}>
                <Text style={[styles.specKey, { color: theme.colors.textMuted }]}>
                  {t.workspace.sizeLimit}
                </Text>
                <Text style={[styles.specVal, { color: theme.colors.text }]}>
                  {preset.minKB}–{preset.maxKB} KB
                </Text>
              </View>
              <View style={styles.specCol}>
                <Text style={[styles.specKey, { color: theme.colors.textMuted }]}>
                  {t.workspace.dimensions}
                </Text>
                <Text style={[styles.specVal, { color: theme.colors.text }]}>
                  {preset.widthPx}×{preset.heightPx} px
                </Text>
              </View>
              <View style={styles.specCol}>
                <Text style={[styles.specKey, { color: theme.colors.textMuted }]}>
                  {t.workspace.format}
                </Text>
                <Text style={[styles.specVal, { color: theme.colors.text }]}>{preset.format}</Text>
              </View>
            </View>
          </View>
        ) : null}

        {isIdCard ? (
          <View style={styles.cardRow}>
            {(
              [
                { slot: 'front' as const, label: t.workspace.frontSide, item: frontId },
                { slot: 'back' as const, label: t.workspace.backSide, item: backId },
              ]
            ).map(card => (
              <Pressable
                key={card.slot}
                onPress={() => pickFiles(card.slot)}
                style={[
                  styles.idSlot,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: card.item ? theme.colors.primary : theme.colors.border,
                  },
                ]}>
                {card.item ? (
                  <FastImage
                    source={{ uri: card.item.uri, cache: FastImage.cacheControl.immutable }}
                    style={styles.idPreview}
                    objectFit="cover"
                  />
                ) : (
                  <Text style={[styles.idPlus, { color: theme.colors.accent }]}>+</Text>
                )}
                <Text style={[styles.idLabel, { color: theme.colors.text }]}>{card.label}</Text>
                <Text style={[styles.idHint, { color: theme.colors.textMuted }]} numberOfLines={1}>
                  {card.item ? card.item.name : t.workspace.tapToPickPhoto}
                </Text>
                <View style={styles.idActionRow}>
                  <Pressable
                    onPress={() => pickFiles(card.slot)}
                    hitSlop={4}
                    style={[
                      styles.idActionBtn,
                      {
                        backgroundColor: theme.colors.surfaceMuted,
                        borderColor: theme.colors.border,
                      },
                    ]}>
                    <FolderIcon color={theme.colors.textSecondary} size={13} />
                    <Text style={[styles.idActionText, { color: theme.colors.textSecondary }]}>
                      Gallery
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => captureFromCamera(card.slot)}
                    hitSlop={4}
                    style={[
                      styles.idActionBtn,
                      {
                        backgroundColor: theme.colors.primarySoft,
                        borderColor: theme.colors.primary,
                      },
                    ]}>
                    <CameraIcon color={theme.colors.accent} size={13} />
                    <Text style={[styles.idActionText, { color: theme.colors.accent }]}>
                      Camera
                    </Text>
                  </Pressable>
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.section}>
            <View
              style={[
                styles.dropZone,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: files.length > 0 ? theme.colors.primary : theme.colors.border,
                },
              ]}>
              <Text style={[styles.dropTitle, { color: theme.colors.text }]}>
                {isMultiImage
                  ? files.length > 0
                    ? t.workspace.addMoreImages
                    : t.workspace.selectImages
                  : isMultiPdf
                    ? files.length > 0
                      ? t.workspace.addMorePdfs
                      : t.workspace.selectPdfsMulti
                    : isSinglePdf
                      ? files.length > 0
                        ? t.workspace.changePdf
                        : t.workspace.selectPdf
                      : files.length > 0
                        ? t.workspace.changePhoto
                        : t.workspace.selectPhoto}
              </Text>
              <Text style={[styles.dropHint, { color: theme.colors.textMuted }]}>
                {isMultiPdf || isSinglePdf
                  ? 'Pick a PDF file or scan directly with your camera'
                  : t.workspace.dropHint}
              </Text>
              <View style={styles.pickerActionRow}>
                <Pressable
                  onPress={() => pickFiles()}
                  style={({ pressed }) => [
                    styles.pickerBtn,
                    {
                      backgroundColor: pressed
                        ? theme.colors.surfaceElevated
                        : theme.colors.surfaceMuted,
                      borderColor: theme.colors.border,
                    },
                  ]}>
                  <FolderIcon color={theme.colors.text} size={16} />
                  <Text style={[styles.pickerBtnText, { color: theme.colors.text }]} numberOfLines={1}>
                    {isMultiPdf || isSinglePdf ? 'Choose PDF' : 'Gallery / Files'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => captureFromCamera()}
                  style={({ pressed }) => [
                    styles.pickerBtn,
                    {
                      backgroundColor: pressed
                        ? theme.colors.primary
                        : theme.colors.primarySoft,
                      borderColor: theme.colors.primary,
                    },
                  ]}>
                  {({ pressed }) => (
                    <>
                      <CameraIcon
                        color={pressed ? theme.colors.primaryText : theme.colors.accent}
                        size={16}
                      />
                      <Text
                        style={[
                          styles.pickerBtnText,
                          {
                            color: pressed ? theme.colors.primaryText : theme.colors.accent,
                          },
                        ]}
                        numberOfLines={1}>
                        {isMultiPdf || isSinglePdf ? 'Scan Camera' : 'Camera'}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
              {isMultiImage || isMultiPdf || isLongImage || isBatchConvert ? (
                <View style={styles.multiShotRow}>
                  <Text style={[styles.multiShotLabel, { color: theme.colors.textSecondary }]}>
                    Multi-Shot Camera (auto-open next · press Back to finish)
                  </Text>
                  <Switch
                    value={multiShotCamera}
                    onValueChange={setMultiShotCamera}
                    trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ) : null}
            </View>

            {files.length > 0 ? (
              <View style={styles.pickedListWrap}>
                <FlashList
                  data={files}
                  renderItem={renderSelectedFile}
                  keyExtractor={fileKeyExtractor}
                  scrollEnabled={false}
                  extraData={theme.mode}
                />
              </View>
            ) : null}
          </View>
        )}

        {isSplitPdf || isOrganizePdf || isPdfToJpg ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              {isOrganizePdf ? 'New Page Order (e.g. 3, 1, 2)' : t.workspace.pagesToExtract}
            </Text>
            <TextInput
              value={pagesInput}
              onChangeText={setPagesInput}
              placeholder={isOrganizePdf ? 'e.g. 3, 1, 2, 1' : t.workspace.pagesPlaceholder}
              placeholderTextColor={theme.colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surfaceMuted,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
            />
            {pdfThumbs.length > 0 ? (
              <View style={styles.thumbStripWrap}>
                <FlashList
                  data={pdfThumbs}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={pdfThumbKeyExtractor}
                  renderItem={renderPdfThumb}
                  extraData={theme.mode}
                />
              </View>
            ) : null}
            <Text style={[styles.helperText, { color: theme.colors.textMuted }]}>
              {files[0]?.pageCount
                ? formatText(t.workspace.detectedPages, { count: files[0].pageCount })
                : t.workspace.pagesHelper}
            </Text>
          </View>
        ) : null}

        {isLongImage ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              How to Join Photos
            </Text>
            <View style={styles.formatRow}>
              {(['vertical', 'horizontal'] as const).map(dir => {
                const active = stitchDirection === dir;
                return (
                  <Pressable
                    key={dir}
                    onPress={() => setStitchDirection(dir)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {dir === 'vertical' ? 'Top to Bottom' : 'Side by Side'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.formatRow}>
              {[0, 8, 16].map(g => {
                const active = stitchGap === g;
                return (
                  <Pressable
                    key={g}
                    onPress={() => setStitchGap(g)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {g === 0 ? 'No gap' : g === 8 ? 'Small gap' : 'Wide gap'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {isCompressPdf ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              How Small?
            </Text>
            <View style={styles.chipWrapRow}>
              {(['high', 'balanced', 'low', 'custom'] as const).map(lvl => {
                const active = compressLevel === lvl;
                return (
                  <Pressable
                    key={lvl}
                    onPress={() => setCompressLevel(lvl)}
                    style={[
                      styles.chipBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {lvl === 'high'
                        ? 'Smallest'
                        : lvl === 'low'
                          ? 'Best Quality'
                          : lvl === 'custom'
                            ? 'Specific KB/MB'
                            : 'Balanced'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {compressLevel === 'custom' ? (
              (() => {
                const parsedVal = parseFloat(pdfTargetValue.trim().replace(',', '.'));
                const parsedKB =
                  Number.isFinite(parsedVal) && parsedVal > 0
                    ? pdfTargetUnit === 'MB'
                      ? parsedVal * 1024
                      : parsedVal
                    : 0;
                const isValidTarget = parsedKB >= 5;
                return (
                  <>
                    <View style={styles.panelHeaderRow}>
                      <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
                        {pdfTargetUnit === 'MB' ? 'ENTER SPECIFIC MB' : 'ENTER SPECIFIC KB'}
                      </Text>
                      <View style={[styles.unitSwitch, { backgroundColor: theme.colors.surfaceMuted }]}>
                        {(['KB', 'MB'] as const).map(u => (
                          <Pressable
                            key={u}
                            onPress={() => setPdfTargetUnit(u)}
                            style={[
                              styles.unitBtn,
                              pdfTargetUnit === u && { backgroundColor: theme.colors.primary },
                            ]}>
                            <Text
                              style={[
                                styles.unitBtnText,
                                {
                                  color:
                                    pdfTargetUnit === u
                                      ? theme.colors.primaryText
                                      : theme.colors.textMuted,
                                },
                              ]}>
                              {u}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>

                    <View
                      style={[
                        styles.targetInputRow,
                        {
                          backgroundColor: theme.colors.surfaceMuted,
                          borderColor:
                            pdfTargetValue.trim() && !isValidTarget
                              ? theme.colors.danger
                              : theme.colors.border,
                        },
                      ]}>
                      <TextInput
                        value={pdfTargetValue}
                        onChangeText={setPdfTargetValue}
                        keyboardType="decimal-pad"
                        selectTextOnFocus
                        placeholder={
                          pdfTargetUnit === 'MB'
                            ? 'Type any MB (e.g. 0.5, 1.5)'
                            : 'Type any KB (e.g. 5, 37, 150)'
                        }
                        placeholderTextColor={theme.colors.textMuted}
                        style={[styles.targetInputFlex, { color: theme.colors.text }]}
                      />
                      {pdfTargetValue.length > 0 ? (
                        <Pressable
                          onPress={() => setPdfTargetValue('')}
                          hitSlop={8}
                          style={styles.clearInputBtn}>
                          <Text style={[styles.clearInputText, { color: theme.colors.textMuted }]}>
                            ×
                          </Text>
                        </Pressable>
                      ) : null}
                      <Text style={[styles.targetUnitSuffix, { color: theme.colors.accent }]}>
                        {pdfTargetUnit}
                      </Text>
                    </View>

                    <Text
                      style={[
                        styles.helperText,
                        {
                          color:
                            pdfTargetValue.trim() && !isValidTarget
                              ? theme.colors.danger
                              : theme.colors.textMuted,
                        },
                      ]}>
                      {!pdfTargetValue.trim()
                        ? 'Min 5 KB · Type any specific KB or MB target (best clarity within your limit).'
                        : !isValidTarget
                          ? 'Minimum target size is 5 KB.'
                          : pdfTargetUnit === 'MB'
                            ? `Target: ≤ ${parsedVal} MB (${Math.round(parsedKB)} KB) · best quality that fits.`
                            : `Target: ≤ ${parsedVal} KB · best quality that fits.`}
                    </Text>

                    <View style={styles.chipWrapRow}>
                      {(
                        [
                          { value: '5', unit: 'KB' as const, label: '5 KB' },
                          { value: '20', unit: 'KB' as const, label: '20 KB' },
                          { value: '50', unit: 'KB' as const, label: '50 KB' },
                          { value: '100', unit: 'KB' as const, label: '100 KB' },
                          { value: '200', unit: 'KB' as const, label: '200 KB' },
                          { value: '500', unit: 'KB' as const, label: '500 KB' },
                          { value: '1', unit: 'MB' as const, label: '1 MB' },
                          { value: '2', unit: 'MB' as const, label: '2 MB' },
                        ]
                      ).map(quick => {
                        const active =
                          pdfTargetUnit === quick.unit && pdfTargetValue.trim() === quick.value;
                        return (
                          <Pressable
                            key={quick.label}
                            onPress={() => {
                              setPdfTargetValue(quick.value);
                              setPdfTargetUnit(quick.unit);
                            }}
                            style={[
                              styles.chipBtn,
                              {
                                backgroundColor: active
                                  ? theme.colors.primarySoft
                                  : theme.colors.surfaceMuted,
                                borderColor: active ? theme.colors.primary : theme.colors.border,
                              },
                            ]}>
                            <Text
                              style={[
                                styles.chipBtnText,
                                {
                                  color: active ? theme.colors.accent : theme.colors.textSecondary,
                                },
                              ]}>
                              {quick.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                );
              })()
            ) : null}
          </View>
        ) : null}

        {isPdfToJpg ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              {t.workspace.outputFormat}
            </Text>
            <View style={styles.formatRow}>
              {(['JPEG', 'PNG', 'WEBP'] as const).map(fmt => {
                const active = pdfImgFormat === fmt;
                return (
                  <Pressable
                    key={fmt}
                    onPress={() => setPdfImgFormat(fmt)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {fmt}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
              SHARPNESS (DPI)
            </Text>
            <View style={styles.formatRow}>
              {[96, 150, 200, 300].map(d => {
                const active = pdfDpi === d;
                return (
                  <Pressable
                    key={d}
                    onPress={() => setPdfDpi(d)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {d === 96 ? 'Basic' : d === 150 ? 'Clear' : d === 200 ? 'Sharp' : 'Print'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: theme.colors.textSecondary }]}>
                Save in black & white
              </Text>
              <Switch
                value={pdfGrayscale}
                onValueChange={setPdfGrayscale}
                trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        ) : null}

        {isWatermarkPdf ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              Text to Stamp on Pages
            </Text>
            <TextInput
              value={watermarkText}
              onChangeText={setWatermarkText}
              placeholder="CONFIDENTIAL"
              placeholderTextColor={theme.colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surfaceMuted,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
            />
            <View style={styles.formatRow}>
              {(['diagonal', 'center', 'bottom'] as const).map(pos => {
                const active = watermarkPos === pos;
                return (
                  <Pressable
                    key={pos}
                    onPress={() => setWatermarkPos(pos)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {pos.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.formatRow}>
              {[0.15, 0.25, 0.45].map(op => {
                const active = watermarkOpacity === op;
                return (
                  <Pressable
                    key={op}
                    onPress={() => setWatermarkOpacity(op)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {`${Math.round(op * 100)}%`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {isRotatePdf ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              Turn Angle
            </Text>
            <View style={styles.formatRow}>
              {([90, 180, 270] as const).map(deg => {
                const active = rotateDeg === deg;
                return (
                  <Pressable
                    key={deg}
                    onPress={() => setRotateDeg(deg)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {`${deg}°`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {isPageNumbers ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              Where to Put Page Numbers
            </Text>
            <View style={styles.formatRow}>
              {(
                [
                  { key: 'bottom_center', label: 'Bottom Ctr' },
                  { key: 'bottom_right', label: 'Bottom Rt' },
                  { key: 'top_right', label: 'Top Rt' },
                ] as const
              ).map(opt => {
                const active = pageNumPos === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setPageNumPos(opt.key)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.formatRow}>
              {(
                [
                  { key: 'x_of_y', label: '1 / N' },
                  { key: 'number', label: '1, 2, 3' },
                ] as const
              ).map(opt => {
                const active = pageNumFormat === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setPageNumFormat(opt.key)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {isCropPdf ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              Trim Extra White Border
            </Text>
            <View style={styles.formatRow}>
              {[5, 10, 15, 20].map(pct => {
                const active = cropMarginPct === pct;
                return (
                  <Pressable
                    key={pct}
                    onPress={() => setCropMarginPct(pct)}
                    style={[
                      styles.formatBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.formatBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {`${pct}%`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {showKbControls ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              {t.workspace.targetSizeRange}
            </Text>
            <View style={styles.twoCol}>
              <View style={styles.col}>
                <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
                  {t.workspace.minKb}
                </Text>
                <TextInput
                  value={minKBInput}
                  onChangeText={setMinKBInput}
                  keyboardType="numeric"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.surfaceMuted,
                      borderColor: theme.colors.border,
                      color: theme.colors.text,
                    },
                  ]}
                />
              </View>
              <View style={styles.col}>
                <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
                  {t.workspace.maxKb}
                </Text>
                <TextInput
                  value={maxKBInput}
                  onChangeText={setMaxKBInput}
                  keyboardType="numeric"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.surfaceMuted,
                      borderColor: theme.colors.border,
                      color: theme.colors.text,
                    },
                  ]}
                />
              </View>
            </View>
          </View>
        ) : null}

        {showDimControls ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <View style={styles.panelHeaderRow}>
              <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
                {t.workspace.dimensions}
              </Text>
              <View style={[styles.unitSwitch, { backgroundColor: theme.colors.surfaceMuted }]}>
                {(['px', 'cm'] as const).map(u => (
                  <Pressable
                    key={u}
                    onPress={() => setUnit(u)}
                    style={[
                      styles.unitBtn,
                      unit === u && { backgroundColor: theme.colors.primary },
                    ]}>
                    <Text
                      style={[
                        styles.unitBtnText,
                        { color: unit === u ? theme.colors.primaryText : theme.colors.textMuted },
                      ]}>
                      {u.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.twoCol}>
              <View style={styles.col}>
                <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
                  {formatText(t.workspace.widthLabel, { unit: unit.toUpperCase() })}
                </Text>
                <TextInput
                  value={widthInput}
                  onChangeText={setWidthInput}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.surfaceMuted,
                      borderColor: theme.colors.border,
                      color: theme.colors.text,
                    },
                  ]}
                />
              </View>
              <View style={styles.col}>
                <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
                  {formatText(t.workspace.heightLabel, { unit: unit.toUpperCase() })}
                </Text>
                <TextInput
                  value={heightInput}
                  onChangeText={setHeightInput}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.surfaceMuted,
                      borderColor: theme.colors.border,
                      color: theme.colors.text,
                    },
                  ]}
                />
              </View>
            </View>

            {unit === 'cm' ? (
              <Text style={[styles.helperText, { color: theme.colors.accent }]}>
                {formatText(t.workspace.dpiOutputHint, {
                  dpi: settings.defaultDpi,
                  w: computedDims.w,
                  h: computedDims.h,
                })}
              </Text>
            ) : null}

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: theme.colors.textSecondary }]}>
                {t.workspace.centerCrop}
              </Text>
              <Switch
                value={cropToExact}
                onValueChange={setCropToExact}
                trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        ) : null}

        {showStampControls ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <View style={styles.switchRow}>
              <View style={styles.col}>
                <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
                  {t.workspace.dopTitle}
                </Text>
                <Text style={[styles.helperText, { color: theme.colors.textMuted }]}>
                  {t.workspace.dopSubtitle}
                </Text>
              </View>
              <Switch
                value={enableStamp}
                onValueChange={setEnableStamp}
                trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {enableStamp ? (
              <View style={styles.stampInputs}>
                <View>
                  <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
                    {t.workspace.candidateName}
                  </Text>
                  <TextInput
                    value={stampName}
                    onChangeText={setStampName}
                    placeholder={t.workspace.candidateNamePlaceholder}
                    placeholderTextColor={theme.colors.textMuted}
                    autoCapitalize="characters"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.colors.surfaceMuted,
                        borderColor: theme.colors.border,
                        color: theme.colors.text,
                      },
                    ]}
                  />
                </View>
                <View>
                  <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
                    {t.workspace.dateOfPhoto}
                  </Text>
                  <TextInput
                    value={stampDate}
                    onChangeText={setStampDate}
                    placeholder="DD-MM-YYYY"
                    placeholderTextColor={theme.colors.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.colors.surfaceMuted,
                        borderColor: theme.colors.border,
                        color: theme.colors.text,
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {showFormatControls ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              {t.workspace.outputFormat}
            </Text>
            <View style={styles.chipWrapRow}>
              {availableFormats.map(fmt => {
                const active = format === fmt;
                return (
                  <Pressable
                    key={fmt}
                    onPress={() => setFormat(fmt)}
                    style={[
                      styles.chipBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {fmt}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {format === 'PNG' && !isLongImage ? (
              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: theme.colors.textSecondary }]}>
                  Keep clear background (PNG)
                </Text>
                <Switch
                  value={preserveAlpha}
                  onValueChange={setPreserveAlpha}
                  trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ) : null}
            <Text style={[styles.helperText, { color: theme.colors.textMuted }]}>
              Opens almost any phone photo (JPG, PNG, WebP, HEIC & more)
            </Text>
          </View>
        ) : null}

        {showEnhanceControls ? (
          <View
            style={[
              styles.panel,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
              Make Photo Clearer
            </Text>
            <View style={styles.chipWrapRow}>
              {ENHANCE_OPTIONS.map(opt => {
                const active = enhance === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setEnhance(opt.key)}
                    style={[
                      styles.chipBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
              PHOTO QUALITY
            </Text>
            <View style={styles.chipWrapRow}>
              {QUALITY_OPTIONS.map(opt => {
                const active = qualityOverride === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setQualityOverride(opt.value)}
                    style={[
                      styles.chipBtn,
                      {
                        backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted,
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipBtnText,
                        { color: active ? theme.colors.primaryText : theme.colors.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
        {/* Optional custom output filename prefix */}
        <View
          style={[
            styles.panel,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
          ]}>
          <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
            File Name (Optional)
          </Text>
          <TextInput
            value={customOutputName}
            onChangeText={setCustomOutputName}
            placeholder={
              isCompressPdf
                ? 'e.g. my_reduced_pdf'
                : isSinglePdf || isMultiPdf || isMultiImage
                  ? 'e.g. my_document'
                  : 'e.g. rahul_ssc_photo'
            }
            placeholderTextColor={theme.colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.surfaceMuted,
                borderColor: theme.colors.border,
                color: theme.colors.text,
              },
            ]}
          />
        </View>
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.borderSubtle,
          },
        ]}>
        {busy && progress ? (
          <View style={styles.progressWrap}>
            <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceMuted }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: theme.colors.primary,
                    width: `${Math.max(4, progress.percent)}%`,
                  },
                ]}
              />
            </View>
            <View style={styles.progressMetaRow}>
              <Text style={[styles.progressText, { color: theme.colors.textSecondary }]}>
                {progress.current}/{progress.total} ({progress.percent}%)
              </Text>
              <Pressable onPress={handleCancelJob} hitSlop={8}>
                <Text style={[styles.cancelJobText, { color: theme.colors.danger }]}>
                  Cancel
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <Pressable
          onPress={handleProcess}
          disabled={busy}
          style={({ pressed }) => [
            styles.processBtn,
            {
              backgroundColor: pressed ? theme.colors.primaryPressed : theme.colors.primary,
              opacity: busy ? 0.75 : 1,
            },
          ]}>
          {busy ? (
            <ActivityIndicator size="small" color={theme.colors.primaryText} />
          ) : (
            <Text style={[styles.processBtnText, { color: theme.colors.primaryText }]}>
              {isIdCard
                ? t.workspace.btnGenerateIdSheet
                : isMultiImage
                  ? t.workspace.btnConvertToPdf
                  : isMultiPdf
                    ? t.workspace.btnMergePdfs
                    : isSplitPdf
                      ? t.workspace.btnExtractPages
                      : isPdfToJpg
                        ? formatText(t.workspace.btnConvertToFormat, { format: pdfImgFormat })
                        : tool.kind === 'convert'
                          ? formatText(t.workspace.btnConvertToFormat, { format })
                          : t.workspace.btnProcessOffline}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  offlineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
  },
  offlineChipText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 26,
  },
  specCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  specLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  specRow: {
    flexDirection: 'row',
    gap: 8,
  },
  specCol: {
    flex: 1,
  },
  specKey: {
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 2,
  },
  specVal: {
    fontSize: 13,
    fontWeight: '800',
  },
  section: {
    gap: 10,
  },
  dropZone: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingVertical: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dropTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  dropHint: {
    fontSize: 11,
    textAlign: 'center',
  },
  pickerActionRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginTop: 6,
  },
  pickerBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  pickerBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  multiShotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
    paddingTop: 4,
  },
  multiShotLabel: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
  },
  idActionRow: {
    flexDirection: 'row',
    gap: 6,
    width: '100%',
    marginTop: 4,
  },
  idActionBtn: {
    flex: 1,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  idActionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pickedListWrap: {
    minHeight: 62,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    padding: 9,
    marginBottom: 8,
  },
  fileThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
  },
  filePdfBadge: {
    width: 44,
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filePdfText: {
    fontSize: 11,
    fontWeight: '800',
  },
  fileMeta: {
    flex: 1,
  },
  fileName: {
    fontSize: 13,
    fontWeight: '700',
  },
  fileSub: {
    fontSize: 11,
    marginTop: 2,
  },
  removeText: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  cardRow: {
    flexDirection: 'row',
    gap: 10,
  },
  idSlot: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 150,
    gap: 6,
  },
  idPreview: {
    width: '100%',
    height: 82,
    borderRadius: 10,
  },
  idPlus: {
    fontSize: 30,
    fontWeight: '600',
  },
  idLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  idHint: {
    fontSize: 11,
    textAlign: 'center',
  },
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  panelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panelTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 5,
  },
  input: {
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  targetInputRow: {
    height: 46,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  targetInputFlex: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    fontWeight: '700',
    paddingVertical: 0,
  },
  clearInputBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  clearInputText: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 22,
  },
  targetUnitSuffix: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  helperText: {
    fontSize: 11,
  },
  unitSwitch: {
    flexDirection: 'row',
    borderRadius: 9,
    padding: 3,
    gap: 2,
  },
  unitBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  unitBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  stampInputs: {
    gap: 10,
    marginTop: 4,
  },
  formatRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formatBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formatBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  chipWrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipBtn: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  bottomBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  processBtn: {
    height: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  processBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  thumbStripWrap: {
    height: 92,
    marginVertical: 4,
  },
  thumbTile: {
    width: 62,
    marginRight: 8,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    paddingBottom: 3,
  },
  thumbTileImg: {
    width: 62,
    height: 68,
  },
  thumbNum: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  progressWrap: {
    marginBottom: 10,
    gap: 6,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cancelJobText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
