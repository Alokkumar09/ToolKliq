import { NativeModules, Platform } from 'react-native';
import type {
  ImageProcessOptions,
  ImageProcessResult,
  NativeExportResult,
  PdfProcessResult,
} from '../types';

interface ImageEngineNative {
  getImageMetadata(uri: string): Promise<{
    bytes: number;
    width: number;
    height: number;
    mimeType: string;
  }>;
  processImage(options: ImageProcessOptions): Promise<ImageProcessResult>;
  stitchImages(
    uris: string[],
    options?: {
      direction?: 'vertical' | 'horizontal';
      gapPx?: number;
      outputFormat?: 'JPEG' | 'PNG' | 'WEBP';
      quality?: number;
      outputFileName?: string;
    },
  ): Promise<ImageProcessResult>;
  batchProcessImages(
    uris: string[],
    options?: {
      outputFormat?: 'JPEG' | 'PNG' | 'WEBP';
      enhance?: string;
      quality?: number;
      preserveAlpha?: boolean;
      filePrefix?: string;
    },
  ): Promise<{
    outputPaths: string[];
    outputUris: string[];
    fileNames: string[];
    firstOutputPath: string;
    firstOutputUri: string;
    firstFileName: string;
    mimeType: string;
    originalBytes: number;
    totalOutputBytes: number;
    count: number;
    width: number;
    height: number;
    format: string;
  }>;
  cancelCurrentJob(): void;
}

interface PdfEngineNative {
  getPdfPageCount(uri: string): Promise<number>;
  renderPdfPreview(uri: string, pageIndex: number): Promise<string>;
  renderPdfThumbnails(
    uri: string,
    maxCount: number,
  ): Promise<{
    totalPages: number;
    thumbnails: Array<{ pageIndex: number; pageNumber: number; uri: string }>;
  }>;
  cancelCurrentJob(): void;
  imagesToPdf(
    uris: string[],
    options?: { outputFileName?: string },
  ): Promise<PdfProcessResult>;
  idCardToA4(
    frontUri: string,
    backUri: string,
    options?: { outputFileName?: string; title?: string },
  ): Promise<PdfProcessResult>;
  mergePdfs(
    uris: string[],
    options?: { outputFileName?: string },
  ): Promise<PdfProcessResult>;
  splitPdf(
    uri: string,
    pageIndices: number[],
    options?: { outputFileName?: string },
  ): Promise<PdfProcessResult>;
  compressPdf(
    uri: string,
    options?: {
      level?: 'high' | 'balanced' | 'low';
      targetBytes?: number;
      outputFileName?: string;
    },
  ): Promise<PdfProcessResult>;
  pdfToImages(
    uri: string,
    options?: {
      format?: 'JPEG' | 'PNG' | 'WEBP';
      pageIndices?: number[];
      dpi?: number;
      quality?: number;
      grayscale?: boolean;
      filePrefix?: string;
    },
  ): Promise<{
    outputPaths: string[];
    outputUris: string[];
    fileNames: string[];
    firstOutputPath: string;
    firstOutputUri: string;
    firstFileName: string;
    mimeType: string;
    originalBytes: number;
    totalOutputBytes: number;
    pageCount: number;
    width: number;
    height: number;
    format: 'JPEG' | 'PNG' | 'WEBP';
  }>;
  watermarkPdf(
    uri: string,
    options?: {
      text?: string;
      opacity?: number;
      position?: 'diagonal' | 'center' | 'bottom';
      outputFileName?: string;
    },
  ): Promise<PdfProcessResult>;
  rotatePdf(
    uri: string,
    degrees: number,
    options?: { outputFileName?: string },
  ): Promise<PdfProcessResult>;
  addPageNumbers(
    uri: string,
    options?: {
      position?: 'bottom_center' | 'bottom_right' | 'top_right' | 'top_center';
      format?: 'number' | 'x_of_y';
      startFrom?: number;
      outputFileName?: string;
    },
  ): Promise<PdfProcessResult>;
  cropPdf(
    uri: string,
    options?: { marginPct?: number; outputFileName?: string },
  ): Promise<PdfProcessResult>;
  organizePdf(
    uri: string,
    orderedPageIndices: number[],
    options?: { outputFileName?: string },
  ): Promise<PdfProcessResult>;
}

interface FileExportNative {
  saveToDownloads(
    sourcePath: string,
    fileName: string,
    mimeType: string,
  ): Promise<NativeExportResult>;
  saveToGallery(
    sourcePath: string,
    fileName: string,
    mimeType: string,
  ): Promise<NativeExportResult>;
  shareFile(sourcePath: string, mimeType: string): Promise<boolean>;
  openFile(sourcePathOrUri: string, mimeType: string): Promise<boolean>;
  capturePhoto(): Promise<{
    uri: string;
    path: string;
    name: string;
    mimeType: string;
    size: number;
  }>;
  cleanupTempCache(): Promise<number>;
  zipFiles(
    sourcePaths: string[],
    zipFileName: string,
  ): Promise<{
    outputPath: string;
    outputUri: string;
    fileName: string;
    mimeType: string;
    bytes: number;
    fileCount: number;
  }>;
}

function getModule<T>(name: string): T | null {
  const mod = NativeModules[name];
  return mod ? (mod as T) : null;
}

function requireModule<T>(name: string): T {
  const mod = getModule<T>(name);
  if (!mod) {
    throw new Error(
      Platform.OS === 'android'
        ? `${name} is not linked. Rebuild the Android app to enable native processing.`
        : `${name} is currently Android-only.`,
    );
  }
  return mod;
}

export const ImageEngine = {
  isAvailable: (): boolean => getModule<ImageEngineNative>('ImageEngineModule') !== null,
  getImageMetadata: (uri: string) =>
    requireModule<ImageEngineNative>('ImageEngineModule').getImageMetadata(uri),
  processImage: (options: ImageProcessOptions) =>
    requireModule<ImageEngineNative>('ImageEngineModule').processImage(options),
  stitchImages: (
    uris: string[],
    options?: {
      direction?: 'vertical' | 'horizontal';
      gapPx?: number;
      outputFormat?: 'JPEG' | 'PNG' | 'WEBP';
      quality?: number;
      outputFileName?: string;
    },
  ) => requireModule<ImageEngineNative>('ImageEngineModule').stitchImages(uris, options),
  batchProcessImages: (
    uris: string[],
    options?: {
      outputFormat?: 'JPEG' | 'PNG' | 'WEBP';
      enhance?: string;
      quality?: number;
      preserveAlpha?: boolean;
      filePrefix?: string;
    },
  ) => requireModule<ImageEngineNative>('ImageEngineModule').batchProcessImages(uris, options),
  cancelCurrentJob: () => {
    getModule<ImageEngineNative>('ImageEngineModule')?.cancelCurrentJob();
  },
};

export const PdfEngine = {
  isAvailable: (): boolean => getModule<PdfEngineNative>('PdfEngineModule') !== null,
  getPdfPageCount: (uri: string) =>
    requireModule<PdfEngineNative>('PdfEngineModule').getPdfPageCount(uri),
  renderPdfPreview: (uri: string, pageIndex: number = 0) =>
    requireModule<PdfEngineNative>('PdfEngineModule').renderPdfPreview(uri, pageIndex),
  renderPdfThumbnails: (uri: string, maxCount: number = 24) =>
    requireModule<PdfEngineNative>('PdfEngineModule').renderPdfThumbnails(uri, maxCount),
  cancelCurrentJob: () => {
    getModule<PdfEngineNative>('PdfEngineModule')?.cancelCurrentJob();
  },
  imagesToPdf: (uris: string[], outputFileName?: string) =>
    requireModule<PdfEngineNative>('PdfEngineModule').imagesToPdf(
      uris,
      outputFileName ? { outputFileName } : undefined,
    ),
  idCardToA4: (frontUri: string, backUri: string, outputFileName?: string, title?: string) =>
    requireModule<PdfEngineNative>('PdfEngineModule').idCardToA4(frontUri, backUri, {
      ...(outputFileName ? { outputFileName } : {}),
      ...(title ? { title } : {}),
    }),
  mergePdfs: (uris: string[], outputFileName?: string) =>
    requireModule<PdfEngineNative>('PdfEngineModule').mergePdfs(
      uris,
      outputFileName ? { outputFileName } : undefined,
    ),
  splitPdf: (uri: string, pageIndices: number[], outputFileName?: string) =>
    requireModule<PdfEngineNative>('PdfEngineModule').splitPdf(
      uri,
      pageIndices,
      outputFileName ? { outputFileName } : undefined,
    ),
  compressPdf: (
    uri: string,
    level: 'high' | 'balanced' | 'low' = 'balanced',
    outputFileName?: string,
    targetKB?: number,
  ) =>
    requireModule<PdfEngineNative>('PdfEngineModule').compressPdf(uri, {
      level,
      ...(outputFileName ? { outputFileName } : {}),
      ...(targetKB && targetKB > 0 ? { targetBytes: Math.round(targetKB * 1024) } : {}),
    }),
  pdfToImages: (
    uri: string,
    options?: {
      format?: 'JPEG' | 'PNG' | 'WEBP';
      pageIndices?: number[];
      dpi?: number;
      quality?: number;
      grayscale?: boolean;
      filePrefix?: string;
    },
  ) => requireModule<PdfEngineNative>('PdfEngineModule').pdfToImages(uri, options ?? {}),
  watermarkPdf: (
    uri: string,
    options: {
      text: string;
      opacity: number;
      position: 'diagonal' | 'center' | 'bottom';
      outputFileName?: string;
    },
  ) => requireModule<PdfEngineNative>('PdfEngineModule').watermarkPdf(uri, options),
  rotatePdf: (uri: string, degrees: 90 | 180 | 270, outputFileName?: string) =>
    requireModule<PdfEngineNative>('PdfEngineModule').rotatePdf(
      uri,
      degrees,
      outputFileName ? { outputFileName } : undefined,
    ),
  addPageNumbers: (
    uri: string,
    options: {
      position: 'bottom_center' | 'bottom_right' | 'top_right' | 'top_center';
      format: 'number' | 'x_of_y';
      startFrom: number;
      outputFileName?: string;
    },
  ) => requireModule<PdfEngineNative>('PdfEngineModule').addPageNumbers(uri, options),
  cropPdf: (uri: string, marginPct: number, outputFileName?: string) =>
    requireModule<PdfEngineNative>('PdfEngineModule').cropPdf(uri, {
      marginPct,
      ...(outputFileName ? { outputFileName } : {}),
    }),
  organizePdf: (uri: string, orderedPageIndices: number[], outputFileName?: string) =>
    requireModule<PdfEngineNative>('PdfEngineModule').organizePdf(
      uri,
      orderedPageIndices,
      outputFileName ? { outputFileName } : undefined,
    ),
};

export const FileExport = {
  isAvailable: (): boolean => getModule<FileExportNative>('FileExportModule') !== null,
  saveToDownloads: (sourcePath: string, fileName: string, mimeType: string) =>
    requireModule<FileExportNative>('FileExportModule').saveToDownloads(
      sourcePath,
      fileName,
      mimeType,
    ),
  saveToGallery: (sourcePath: string, fileName: string, mimeType: string) =>
    requireModule<FileExportNative>('FileExportModule').saveToGallery(
      sourcePath,
      fileName,
      mimeType,
    ),
  shareFile: (sourcePath: string, mimeType: string) =>
    requireModule<FileExportNative>('FileExportModule').shareFile(sourcePath, mimeType),
  openFile: (sourcePathOrUri: string, mimeType: string) =>
    requireModule<FileExportNative>('FileExportModule').openFile(sourcePathOrUri, mimeType),
  capturePhoto: () => {
    const mod = requireModule<FileExportNative>('FileExportModule');
    if (typeof mod.capturePhoto !== 'function') {
      throw new Error(
        'Camera support needs an app rebuild. Run npx react-native run-android to update the app.',
      );
    }
    return mod.capturePhoto();
  },
  cleanupTempCache: async (): Promise<number> => {
    const mod = getModule<FileExportNative>('FileExportModule');
    if (!mod) {
      return 0;
    }
    return mod.cleanupTempCache();
  },
  zipFiles: (sourcePaths: string[], zipFileName: string) =>
    requireModule<FileExportNative>('FileExportModule').zipFiles(sourcePaths, zipFileName),
};
