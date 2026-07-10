import Store from 'electron-store';
import { defaultSettings, type AppSettings } from '../shared/types.js';

const store = new Store<{ settings: AppSettings }>({
  name: 'settings',
  defaults: {
    settings: defaultSettings
  }
});

export function loadSettings(): AppSettings {
  return {
    ...defaultSettings,
    ...store.get('settings'),
    resize: {
      ...defaultSettings.resize,
      ...store.get('settings').resize
    }
  };
}

export function saveSettings(settings: AppSettings): AppSettings {
  const sanitized = {
    ...defaultSettings,
    ...settings,
    quality: Math.max(1, Math.min(100, Number(settings.quality) || defaultSettings.quality)),
    resize: {
      maxWidth: positiveNumberOrUndefined(settings.resize.maxWidth),
      maxHeight: positiveNumberOrUndefined(settings.resize.maxHeight)
    }
  };
  store.set('settings', sanitized);
  return sanitized;
}

function positiveNumberOrUndefined(value?: number): number | undefined {
  if (!value || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.round(value);
}
