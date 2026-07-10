import { supportedInputExtensions, outputFormats, type OutputFormat } from './types.js';

export function normalizeExtension(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const fileName = normalized.slice(normalized.lastIndexOf('/') + 1);
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : '';
}

export function isSupportedInput(filePath: string): boolean {
  return supportedInputExtensions.includes(normalizeExtension(filePath) as (typeof supportedInputExtensions)[number]);
}

export function isSupportedOutputFormat(format: string): format is OutputFormat {
  return outputFormats.includes(format as OutputFormat);
}

export function extensionForOutputFormat(format: OutputFormat): string {
  return format === 'jpeg' ? '.jpg' : `.${format}`;
}

export function bytesToHuman(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

export function savedPercent(originalSize: number, optimizedSize?: number): number {
  if (!optimizedSize || originalSize <= 0) return 0;
  return Math.max(0, Math.round(((originalSize - optimizedSize) / originalSize) * 100));
}
