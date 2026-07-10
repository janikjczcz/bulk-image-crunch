import { describe, expect, it } from 'vitest';
import { isSupportedInput, isSupportedOutputFormat } from './format.js';

describe('format validation', () => {
  it('accepts supported input image extensions case-insensitively', () => {
    expect(isSupportedInput('/tmp/photo.JPG')).toBe(true);
    expect(isSupportedInput('/tmp/photo.tiff')).toBe(true);
  });

  it('rejects unsupported input image extensions', () => {
    expect(isSupportedInput('/tmp/photo.gif')).toBe(false);
    expect(isSupportedInput('/tmp/photo.svg')).toBe(false);
  });

  it('validates supported output formats', () => {
    expect(isSupportedOutputFormat('webp')).toBe(true);
    expect(isSupportedOutputFormat('gif')).toBe(false);
  });
});
