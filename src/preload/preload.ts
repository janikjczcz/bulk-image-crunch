import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { AppSettings, ImageFileRecord, ProcessingProgress, ProcessingRequest } from '../shared/types.js';
import type { ElectronApi } from './types.js';

const api: ElectronApi = {
  selectFiles: () => ipcRenderer.invoke('files:select'),
  selectFolder: () => ipcRenderer.invoke('folder:select'),
  addDroppedFiles: (files: File[]) => ipcRenderer.invoke('files:addDroppedPaths', files.map(file => webUtils.getPathForFile(file)).filter(Boolean)),
  chooseOutputFolder: () => ipcRenderer.invoke('folder:chooseOutput'),
  loadSettings: () => ipcRenderer.invoke('settings:load'),
  saveSettings: (settings: AppSettings) => ipcRenderer.invoke('settings:save', settings),
  startProcessing: (request: ProcessingRequest & { rootFolder?: string }) => ipcRenderer.invoke('processing:start', request),
  cancelProcessing: () => ipcRenderer.invoke('processing:cancel'),
  generatePreview: (file: ImageFileRecord, settings: AppSettings) => ipcRenderer.invoke('preview:generate', file, settings),
  openFolder: (folderPath: string) => ipcRenderer.invoke('folder:open', folderPath),
  onProcessingProgress: (callback: (progress: ProcessingProgress) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: ProcessingProgress) => callback(progress);
    ipcRenderer.on('processing:progress', listener);
    return () => ipcRenderer.removeListener('processing:progress', listener);
  }
};

contextBridge.exposeInMainWorld('imageCrunch', api);
