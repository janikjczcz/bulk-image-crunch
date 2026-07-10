import { describe, expect, it } from 'vitest';
import { defaultSettings, type AppSettings } from '../shared/types.js';

function sanitizeSettings(settings: AppSettings): AppSettings {
  return {
    ...defaultSettings,
    ...settings,
    quality: Math.max(1, Math.min(100, Number(settings.quality) || defaultSettings.quality)),
    resize: {
      maxWidth: settings.resize.maxWidth && settings.resize.maxWidth > 0 ? Math.round(settings.resize.maxWidth) : undefined,
      maxHeight: settings.resize.maxHeight && settings.resize.maxHeight > 0 ? Math.round(settings.resize.maxHeight) : undefined
    }
  };
}

describe('settings persistence sanitization', () => {
  it('clamps quality and removes invalid resize values', () => {
    const settings = sanitizeSettings({
      ...defaultSettings,
      quality: 140,
      resize: { maxWidth: -1, maxHeight: 1200.7 }
    });

    expect(settings.quality).toBe(100);
    expect(settings.resize.maxWidth).toBeUndefined();
    expect(settings.resize.maxHeight).toBe(1201);
  });
});
