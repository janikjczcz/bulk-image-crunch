import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildOutputPath, resolveOutputPath } from './outputPath.js';
import { defaultSettings } from '../shared/types.js';

let tempDir = '';

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bic-'));
});

afterEach(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('output path generation', () => {
  it('replaces the extension with the selected output format', () => {
    const output = buildOutputPath({
      file: { path: path.join(tempDir, 'hero.jpg'), fileName: 'hero.jpg', parentFolder: tempDir },
      settings: { ...defaultSettings, outputLocationMode: 'next-to-original', outputFormat: 'webp' }
    });
    expect(output).toBe(path.join(tempDir, 'hero.webp'));
  });

  it('appends optimized when a conflict exists by default', () => {
    fs.writeFileSync(path.join(tempDir, 'hero.webp'), '');
    const result = resolveOutputPath({
      file: { path: path.join(tempDir, 'hero.jpg'), fileName: 'hero.jpg', parentFolder: tempDir },
      settings: { ...defaultSettings, outputLocationMode: 'next-to-original', outputFormat: 'webp', conflictBehavior: 'append' }
    });
    expect(result.outputPath).toBe(path.join(tempDir, 'hero-optimized.webp'));
  });

  it('skips when configured to skip conflicts', () => {
    fs.writeFileSync(path.join(tempDir, 'hero.webp'), '');
    const result = resolveOutputPath({
      file: { path: path.join(tempDir, 'hero.jpg'), fileName: 'hero.jpg', parentFolder: tempDir },
      settings: { ...defaultSettings, outputLocationMode: 'next-to-original', outputFormat: 'webp', conflictBehavior: 'skip' }
    });
    expect(result.skipped).toBe(true);
  });
});
