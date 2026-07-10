export const supportedInputExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff'] as const;
export const outputFormats = ['webp', 'jpeg', 'png', 'avif'] as const;

export type OutputFormat = (typeof outputFormats)[number];
export type OutputLocationMode = 'next-to-original' | 'subfolder' | 'custom';
export type ConflictBehavior = 'skip' | 'overwrite' | 'append';
export type QueueStatus = 'queued' | 'processing' | 'success' | 'error' | 'cancelled';
export type PresetId = 'web-standard' | 'high-quality' | 'maximum-savings' | 'avif-compact' | 'custom';

export interface ImageFileRecord {
  id: string;
  path: string;
  fileName: string;
  parentFolder: string;
  extension: string;
  format: string;
  width: number;
  height: number;
  originalSize: number;
  status: QueueStatus;
  optimizedSize?: number;
  outputPath?: string;
  error?: string;
}

export interface ResizeSettings {
  maxWidth?: number;
  maxHeight?: number;
}

export interface AppSettings {
  outputFormat: OutputFormat;
  quality: number;
  resize: ResizeSettings;
  removeMetadata: boolean;
  outputLocationMode: OutputLocationMode;
  customOutputFolder?: string;
  preserveFolderStructure: boolean;
  conflictBehavior: ConflictBehavior;
  selectedPreset: PresetId;
}

export interface ProcessingRequest {
  files: ImageFileRecord[];
  settings: AppSettings;
}

export interface ProcessingProgress {
  file: ImageFileRecord;
  processed: number;
  total: number;
  successful: number;
  failed: number;
  cancelled: number;
}

export interface ProcessingSummary {
  files: ImageFileRecord[];
  processed: number;
  total: number;
  successful: number;
  failed: number;
  cancelled: number;
}

export interface PreviewResult {
  originalUrl: string;
  optimizedUrl?: string;
  optimizedSize?: number;
  error?: string;
}

export const defaultSettings: AppSettings = {
  outputFormat: 'webp',
  quality: 75,
  resize: {},
  removeMetadata: true,
  outputLocationMode: 'subfolder',
  preserveFolderStructure: false,
  conflictBehavior: 'append',
  selectedPreset: 'web-standard'
};

export const presets: Record<Exclude<PresetId, 'custom'>, Partial<AppSettings> & { label: string }> = {
  'web-standard': {
    label: 'Web Standard',
    outputFormat: 'webp',
    quality: 75,
    removeMetadata: true
  },
  'high-quality': {
    label: 'High Quality',
    outputFormat: 'webp',
    quality: 85,
    removeMetadata: true
  },
  'maximum-savings': {
    label: 'Maximum Savings',
    outputFormat: 'webp',
    quality: 65,
    removeMetadata: true
  },
  'avif-compact': {
    label: 'AVIF Compact',
    outputFormat: 'avif',
    quality: 55,
    removeMetadata: true
  }
};
