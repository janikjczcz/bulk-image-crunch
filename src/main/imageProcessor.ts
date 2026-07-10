import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { fileUrl } from './fileService.js';
import { resolveOutputPath } from './outputPath.js';
import type { AppSettings, ImageFileRecord, PreviewResult } from '../shared/types.js';

export async function processImage(
  file: ImageFileRecord,
  settings: AppSettings,
  signal?: AbortSignal,
  rootFolder?: string
): Promise<ImageFileRecord> {
  if (signal?.aborted) return { ...file, status: 'cancelled', error: 'Cancelled.' };

  const resolved = resolveOutputPath({ file, settings, rootFolder });
  if (resolved.skipped || !resolved.outputPath) {
    return { ...file, status: 'error', error: resolved.error ?? 'Skipped due to filename conflict.' };
  }

  await fs.mkdir(path.dirname(resolved.outputPath), { recursive: true });

  try {
    let pipeline = sharp(file.path, { failOn: 'none' }).rotate();
    if (settings.resize.maxWidth || settings.resize.maxHeight) {
      pipeline = pipeline.resize({
        width: settings.resize.maxWidth,
        height: settings.resize.maxHeight,
        fit: 'inside',
        withoutEnlargement: true
      });
    }

    if (!settings.removeMetadata) {
      pipeline = pipeline.keepMetadata();
    }

    pipeline = applyOutputFormat(pipeline, settings);

    if (signal?.aborted) return { ...file, status: 'cancelled', error: 'Cancelled.' };
    await pipeline.toFile(resolved.outputPath);

    const stat = await fs.stat(resolved.outputPath);
    return {
      ...file,
      status: 'success',
      optimizedSize: stat.size,
      outputPath: resolved.outputPath,
      error: undefined
    };
  } catch (error) {
    if (signal?.aborted) return { ...file, status: 'cancelled', error: 'Cancelled.' };
    return {
      ...file,
      status: 'error',
      error: error instanceof Error ? error.message : 'Processing failed.'
    };
  }
}

export async function generatePreview(file: ImageFileRecord, settings: AppSettings): Promise<PreviewResult> {
  const tempPath = path.join(os.tmpdir(), `bulk-image-crunch-preview-${file.id}.${settings.outputFormat}`);
  try {
    let pipeline = sharp(file.path, { failOn: 'none' }).rotate();
    if (settings.resize.maxWidth || settings.resize.maxHeight) {
      pipeline = pipeline.resize({
        width: settings.resize.maxWidth,
        height: settings.resize.maxHeight,
        fit: 'inside',
        withoutEnlargement: true
      });
    }
    pipeline = applyOutputFormat(pipeline, settings);
    await pipeline.toFile(tempPath);
    const stat = await fs.stat(tempPath);
    return {
      originalUrl: fileUrl(file.path),
      optimizedUrl: fileUrl(tempPath),
      optimizedSize: stat.size
    };
  } catch (error) {
    return {
      originalUrl: fileUrl(file.path),
      error: error instanceof Error ? error.message : 'Preview generation failed.'
    };
  }
}

function applyOutputFormat(pipeline: sharp.Sharp, settings: AppSettings): sharp.Sharp {
  switch (settings.outputFormat) {
    case 'jpeg':
      return pipeline.jpeg({ quality: settings.quality, mozjpeg: true });
    case 'png':
      return pipeline.png({ quality: settings.quality, compressionLevel: 9 });
    case 'avif':
      return pipeline.avif({ quality: settings.quality, effort: 4 });
    case 'webp':
    default:
      return pipeline.webp({ quality: settings.quality, effort: 4 });
  }
}
