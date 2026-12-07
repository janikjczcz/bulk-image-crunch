import path from 'node:path';
import { BrowserWindow, ipcMain } from 'electron';
import { hydrateMixedPaths, selectImageFiles, selectImageFolder, chooseOutputFolder, openFolder } from './fileService.js';
import { generatePreview } from './imageProcessor.js';
import { ProcessingQueue } from './processingQueue.js';
import { loadSettings, saveSettings } from './settingsStore.js';
import { isSupportedOutputFormat } from '../shared/format.js';
import type { AppSettings, ImageFileRecord, ProcessingRequest } from '../shared/types.js';

const queue = new ProcessingQueue(4);

export function registerIpcHandlers(mainWindow: BrowserWindow): void {
  const handle: typeof ipcMain.handle = (channel, listener) => {
    ipcMain.removeHandler(channel);
    ipcMain.handle(channel, (event, ...args) => {
      if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame) throw new Error('Unauthorized IPC sender.');
      return listener(event, ...args);
    });
  };
  handle('files:select', () => selectImageFiles());
  handle('folder:select', () => selectImageFolder());
  handle('folder:chooseOutput', () => chooseOutputFolder());
  handle('settings:load', () => loadSettings());
  handle('settings:save', (_event, settings: AppSettings) => saveSettings(validateSettings(settings)));

  handle('files:addDroppedPaths', async (_event, paths: string[]) => {
    const safePaths = Array.isArray(paths) ? paths.filter((item) => typeof item === 'string' && path.isAbsolute(item)) : [];
    return hydrateMixedPaths(safePaths);
  });

  handle('processing:start', async (_event, request: ProcessingRequest & { rootFolder?: string }) => {
    const settings = validateSettings(request.settings);
    const files = validateFiles(request.files);
    return queue.run(
      files,
      settings,
      (progress) => mainWindow.webContents.send('processing:progress', progress),
      request.rootFolder
    );
  });

  handle('processing:cancel', () => {
    queue.cancel();
  });

  handle('preview:generate', (_event, file: ImageFileRecord, settings: AppSettings) => {
    const [validatedFile] = validateFiles([file]);
    return generatePreview(validatedFile, validateSettings(settings));
  });

  handle('folder:open', (_event, folderPath: string) => {
    if (typeof folderPath !== 'string' || !path.isAbsolute(folderPath)) {
      throw new Error('Invalid folder path.');
    }
    return openFolder(folderPath);
  });
}

function validateSettings(settings: AppSettings): AppSettings {
  if (!settings || !isSupportedOutputFormat(settings.outputFormat)) {
    throw new Error('Invalid output settings.');
  }
  return saveSettings({
    ...settings,
    quality: Math.max(1, Math.min(100, Number(settings.quality) || 75)),
    customOutputFolder:
      settings.customOutputFolder && path.isAbsolute(settings.customOutputFolder) ? settings.customOutputFolder : undefined
  });
}

function validateFiles(files: ImageFileRecord[]): ImageFileRecord[] {
  if (!Array.isArray(files)) throw new Error('Invalid file list.');
  return files.map((file) => {
    if (!file || typeof file.path !== 'string' || !path.isAbsolute(file.path)) {
      throw new Error('Invalid image path.');
    }
    return { ...file, fileName: path.basename(file.path), parentFolder: path.dirname(file.path) };
  });
}
