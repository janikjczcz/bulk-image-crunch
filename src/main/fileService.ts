import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { dialog, shell } from 'electron';
import sharp from 'sharp';
import { isSupportedInput, normalizeExtension } from '../shared/format.js';
import type { ImageFileRecord } from '../shared/types.js';

const maxFolderFiles = 5000;

export interface FileSelectionResult {
  files: ImageFileRecord[];
  ignored: string[];
}

export async function selectImageFiles(): Promise<FileSelectionResult> {
  const result = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'tif', 'tiff'] }]
  });
  if (result.canceled) return { files: [], ignored: [] };
  return hydrateFilePaths(result.filePaths);
}

export async function selectImageFolder(): Promise<FileSelectionResult & { rootFolder?: string }> {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  if (result.canceled || !result.filePaths[0]) return { files: [], ignored: [] };
  const rootFolder = result.filePaths[0];
  const discovered = await discoverImages(rootFolder);
  const hydrated = await hydrateFilePaths(discovered.paths);
  return { ...hydrated, ignored: [...discovered.ignored, ...hydrated.ignored], rootFolder };
}

export async function chooseOutputFolder(): Promise<string | undefined> {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] });
  return result.canceled ? undefined : result.filePaths[0];
}

export async function hydrateFilePaths(filePaths: string[]): Promise<FileSelectionResult> {
  const uniquePaths = [...new Set(filePaths.map((filePath) => path.resolve(filePath)))];
  const files: ImageFileRecord[] = [];
  const ignored: string[] = [];

  for (const filePath of uniquePaths) {
    try {
      const stat = await fs.stat(filePath);
      if (!stat.isFile() || !isSupportedInput(filePath)) {
        ignored.push(filePath);
        continue;
      }

      const metadata = await sharp(filePath, { failOn: 'none' }).metadata();
      if (!metadata.width || !metadata.height) {
        ignored.push(filePath);
        continue;
      }

      files.push({
        id: createFileId(filePath, stat.size),
        path: filePath,
        fileName: path.basename(filePath),
        parentFolder: path.dirname(filePath),
        extension: normalizeExtension(filePath),
        format: metadata.format ?? normalizeExtension(filePath).replace('.', ''),
        width: metadata.width,
        height: metadata.height,
        originalSize: stat.size,
        status: 'queued'
      });
    } catch {
      ignored.push(filePath);
    }
  }

  return { files, ignored };
}

export async function hydrateMixedPaths(inputPaths: string[]): Promise<FileSelectionResult> {
  const filesToHydrate: string[] = [];
  const ignored: string[] = [];

  for (const inputPath of [...new Set(inputPaths.map((filePath) => path.resolve(filePath)))]) {
    try {
      const stat = await fs.stat(inputPath);
      if (stat.isDirectory()) {
        const discovered = await discoverImages(inputPath);
        filesToHydrate.push(...discovered.paths);
        ignored.push(...discovered.ignored);
      } else {
        filesToHydrate.push(inputPath);
      }
    } catch {
      ignored.push(inputPath);
    }
  }

  const hydrated = await hydrateFilePaths(filesToHydrate);
  return { files: hydrated.files, ignored: [...ignored, ...hydrated.ignored] };
}

export async function discoverImages(rootFolder: string): Promise<{ paths: string[]; ignored: string[] }> {
  const paths: string[] = [];
  const ignored: string[] = [];

  async function walk(folder: string): Promise<void> {
    if (paths.length >= maxFolderFiles) return;
    const entries = await fs.readdir(folder, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        await walk(entryPath);
      } else if (entry.isFile() && isSupportedInput(entryPath)) {
        paths.push(entryPath);
      } else if (entry.isFile()) {
        ignored.push(entryPath);
      }
      if (paths.length >= maxFolderFiles) break;
    }
  }

  await walk(path.resolve(rootFolder));
  return { paths, ignored };
}

export function fileUrl(filePath: string): string {
  return pathToFileURL(path.resolve(filePath)).toString();
}

export async function openFolder(folderPath: string): Promise<void> {
  const resolved = path.resolve(folderPath);
  if (!(await fs.stat(resolved)).isDirectory()) throw new Error('Not a directory.');
  const error = await shell.openPath(resolved);
  if (error) throw new Error(error);
}

function createFileId(filePath: string, size: number): string {
  return Buffer.from(`${filePath}:${size}`).toString('base64url');
}
