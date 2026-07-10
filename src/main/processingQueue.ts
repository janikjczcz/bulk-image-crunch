import { processImage } from './imageProcessor.js';
import type { AppSettings, ImageFileRecord, ProcessingProgress, ProcessingSummary } from '../shared/types.js';

export class ProcessingQueue {
  private controller?: AbortController;

  constructor(private readonly concurrency = 4) {}

  cancel(): void {
    this.controller?.abort();
  }

  async run(
    files: ImageFileRecord[],
    settings: AppSettings,
    onProgress: (progress: ProcessingProgress) => void,
    rootFolder?: string
  ): Promise<ProcessingSummary> {
    this.controller = new AbortController();
    const results: ImageFileRecord[] = [...files];
    let cursor = 0;
    let processed = 0;
    let successful = 0;
    let failed = 0;
    let cancelled = 0;

    const worker = async (): Promise<void> => {
      while (cursor < files.length && !this.controller?.signal.aborted) {
        const index = cursor;
        cursor += 1;
        results[index] = { ...files[index], status: 'processing' };
        onProgress({ file: results[index], processed, total: files.length, successful, failed, cancelled });

        const next = await processImage(files[index], settings, this.controller?.signal, rootFolder);
        results[index] = next;
        processed += 1;
        if (next.status === 'success') successful += 1;
        if (next.status === 'error') failed += 1;
        if (next.status === 'cancelled') cancelled += 1;
        onProgress({ file: next, processed, total: files.length, successful, failed, cancelled });
      }
    };

    await Promise.all(Array.from({ length: Math.min(this.concurrency, files.length) }, worker));

    if (this.controller.signal.aborted) {
      for (let index = 0; index < results.length; index += 1) {
        if (results[index].status === 'queued') {
          results[index] = { ...results[index], status: 'cancelled', error: 'Cancelled.' };
          cancelled += 1;
        }
      }
    }

    return { files: results, processed, total: files.length, successful, failed, cancelled };
  }
}
