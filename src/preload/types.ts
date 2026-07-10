import type {
  AppSettings,
  ImageFileRecord,
  PreviewResult,
  ProcessingProgress,
  ProcessingRequest,
  ProcessingSummary
} from '../shared/types.js';

export interface ElectronApi {
  selectFiles: () => Promise<{ files: ImageFileRecord[]; ignored: string[] }>;
  selectFolder: () => Promise<{ files: ImageFileRecord[]; ignored: string[]; rootFolder?: string }>;
  addDroppedPaths: (paths: string[]) => Promise<{ files: ImageFileRecord[]; ignored: string[] }>;
  chooseOutputFolder: () => Promise<string | undefined>;
  loadSettings: () => Promise<AppSettings>;
  saveSettings: (settings: AppSettings) => Promise<AppSettings>;
  startProcessing: (request: ProcessingRequest & { rootFolder?: string }) => Promise<ProcessingSummary>;
  cancelProcessing: () => Promise<void>;
  generatePreview: (file: ImageFileRecord, settings: AppSettings) => Promise<PreviewResult>;
  openFolder: (folderPath: string) => Promise<void>;
  onProcessingProgress: (callback: (progress: ProcessingProgress) => void) => () => void;
}

declare global {
  interface Window {
    imageCrunch: ElectronApi;
  }
}
