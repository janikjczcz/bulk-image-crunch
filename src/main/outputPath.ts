import fs from 'node:fs';
import path from 'node:path';
import { extensionForOutputFormat } from '../shared/format.js';
import type { AppSettings, ImageFileRecord } from '../shared/types.js';

export interface OutputPathOptions {
  file: Pick<ImageFileRecord, 'path' | 'fileName' | 'parentFolder'>;
  settings: AppSettings;
  rootFolder?: string;
}

export function getBaseOutputDirectory({ file, settings, rootFolder }: OutputPathOptions): string {
  if (settings.outputLocationMode === 'custom' && settings.customOutputFolder) {
    if (settings.preserveFolderStructure && rootFolder) {
      const relativeFolder = path.relative(rootFolder, file.parentFolder);
      if (relativeFolder === '..' || relativeFolder.startsWith(`..${path.sep}`) || path.isAbsolute(relativeFolder)) {
        return settings.customOutputFolder;
      }
      return path.join(settings.customOutputFolder, relativeFolder);
    }
    return settings.customOutputFolder;
  }

  if (settings.outputLocationMode === 'subfolder') {
    return path.join(file.parentFolder, 'optimized');
  }

  return file.parentFolder;
}

export function buildOutputPath(options: OutputPathOptions): string {
  const { file, settings } = options;
  const outputDir = getBaseOutputDirectory(options);
  const extension = extensionForOutputFormat(settings.outputFormat);
  const baseName = path.basename(file.fileName, path.extname(file.fileName));
  return path.join(outputDir, `${baseName}${extension}`);
}

export function resolveOutputPath(options: OutputPathOptions): { outputPath?: string; skipped: boolean; error?: string } {
  const initialPath = buildOutputPath(options);
  const inputPath = path.resolve(options.file.path);
  const resolvedInitial = path.resolve(initialPath);

  if (inputPath === resolvedInitial && options.settings.conflictBehavior !== 'overwrite') {
    const parsed = path.parse(initialPath);
    return {
      outputPath: path.join(parsed.dir, `${parsed.name}-optimized${parsed.ext}`),
      skipped: false
    };
  }

  if (!fs.existsSync(initialPath) || options.settings.conflictBehavior === 'overwrite') {
    return { outputPath: initialPath, skipped: false };
  }

  if (options.settings.conflictBehavior === 'skip') {
    return { skipped: true, error: 'Output file already exists.' };
  }

  const parsed = path.parse(initialPath);
  let candidate = path.join(parsed.dir, `${parsed.name}-optimized${parsed.ext}`);
  let index = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(parsed.dir, `${parsed.name}-optimized-${index}${parsed.ext}`);
    index += 1;
  }

  return { outputPath: candidate, skipped: false };
}
