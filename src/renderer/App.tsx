import { useEffect, useMemo, useState } from 'react';
import { bytesToHuman, savedPercent } from '../shared/format';
import { defaultSettings, presets, type AppSettings, type ImageFileRecord, type PresetId, type PreviewResult } from '../shared/types';

const api = window.imageCrunch;

export function App() {
  const [files, setFiles] = useState<ImageFileRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [ignoredMessage, setIgnoredMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [rootFolder, setRootFolder] = useState<string>();
  const [preview, setPreview] = useState<PreviewResult>();
  const [zoom, setZoom] = useState(100);
  const [progress, setProgress] = useState({ processed: 0, total: 0, successful: 0, failed: 0, cancelled: 0 });

  const selectedFile = files.find((file) => file.id === selectedId) ?? files[0];

  useEffect(() => {
    api.loadSettings().then(setSettings).catch(() => undefined);
    return api.onProcessingProgress((event) => {
      setProgress({
        processed: event.processed,
        total: event.total,
        successful: event.successful,
        failed: event.failed,
        cancelled: event.cancelled
      });
      setFiles((current) => current.map((file) => (file.id === event.file.id ? event.file : file)));
    });
  }, []);

  useEffect(() => {
    if (!selectedId && files.length > 0) setSelectedId(files[0].id);
  }, [files, selectedId]);

  useEffect(() => {
    if (!selectedFile) {
      setPreview(undefined);
      return;
    }
    let cancelled = false;
    api.generatePreview(selectedFile, settings).then((result) => {
      if (!cancelled) setPreview(result);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedFile?.id, settings.outputFormat, settings.quality, settings.resize.maxWidth, settings.resize.maxHeight]);

  const totals = useMemo(() => {
    const original = files.reduce((sum, file) => sum + file.originalSize, 0);
    const optimized = files.reduce((sum, file) => sum + (file.optimizedSize ?? 0), 0);
    return {
      original,
      optimized,
      saved: Math.max(0, original - optimized),
      percent: optimized ? savedPercent(original, optimized) : 0,
      done: files.filter((file) => file.status === 'success').length,
      failed: files.filter((file) => file.status === 'error').length
    };
  }, [files]);

  async function addFiles() {
    const result = await api.selectFiles();
    mergeFiles(result.files);
    reportIgnored(result.ignored);
  }

  async function addFolder() {
    const result = await api.selectFolder();
    mergeFiles(result.files);
    setRootFolder(result.rootFolder);
    reportIgnored(result.ignored);
  }

  async function chooseCustomFolder() {
    const folder = await api.chooseOutputFolder();
    if (folder) updateSettings({ outputLocationMode: 'custom', customOutputFolder: folder });
  }

  async function onDrop(event: React.DragEvent) {
    event.preventDefault();
    const paths = Array.from(event.dataTransfer.files)
      .map((file) => (file as File & { path?: string }).path)
      .filter((filePath): filePath is string => Boolean(filePath));
    const result = await api.addDroppedPaths(paths);
    mergeFiles(result.files);
    reportIgnored(result.ignored);
  }

  function mergeFiles(nextFiles: ImageFileRecord[]) {
    setFiles((current) => {
      const byPath = new Map(current.map((file) => [file.path, file]));
      for (const file of nextFiles) byPath.set(file.path, file);
      return [...byPath.values()];
    });
  }

  function reportIgnored(ignored: string[]) {
    setIgnoredMessage(ignored.length ? `${ignored.length} unsupported or unreadable item${ignored.length === 1 ? '' : 's'} ignored.` : '');
  }

  function updateSettings(patch: Partial<AppSettings>) {
    const next = { ...settings, ...patch, selectedPreset: patch.selectedPreset ?? 'custom' };
    setSettings(next);
    void api.saveSettings(next);
  }

  function applyPreset(presetId: PresetId) {
    if (presetId === 'custom') return;
    const preset = presets[presetId];
    updateSettings({
      outputFormat: preset.outputFormat ?? settings.outputFormat,
      quality: preset.quality ?? settings.quality,
      removeMetadata: preset.removeMetadata ?? settings.removeMetadata,
      selectedPreset: presetId
    });
  }

  async function startProcessing() {
    setIsProcessing(true);
    setProgress({ processed: 0, total: files.length, successful: 0, failed: 0, cancelled: 0 });
    setFiles((current) => current.map((file) => ({ ...file, status: file.status === 'success' ? 'success' : 'queued', error: undefined })));
    try {
      const summary = await api.startProcessing({ files: files.filter((file) => file.status !== 'success'), settings, rootFolder });
      setFiles((current) => current.map((file) => summary.files.find((next) => next.id === file.id) ?? file));
    } finally {
      setIsProcessing(false);
    }
  }

  async function retryFailed() {
    const retryFiles = files.filter((file) => file.status === 'error');
    if (!retryFiles.length) return;
    setIsProcessing(true);
    try {
      const summary = await api.startProcessing({ files: retryFiles.map((file) => ({ ...file, status: 'queued', error: undefined })), settings, rootFolder });
      setFiles((current) => current.map((file) => summary.files.find((next) => next.id === file.id) ?? file));
    } finally {
      setIsProcessing(false);
    }
  }

  function removeCompleted() {
    setFiles((current) => current.filter((file) => file.status !== 'success'));
  }

  const progressPercent = progress.total ? Math.round((progress.processed / progress.total) * 100) : 0;

  return (
    <div className="app-shell" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
      <header className="topbar">
        <div>
          <h1>Bulk Image Crunch</h1>
          <p>Local batch optimization for production-ready image exports.</p>
        </div>
        <div className="toolbar">
          <button onClick={addFiles}>Add files</button>
          <button onClick={addFolder}>Add folder</button>
          <button onClick={() => setFiles([])} disabled={!files.length || isProcessing}>Clear list</button>
        </div>
      </header>

      {ignoredMessage && <div className="notice">{ignoredMessage}</div>}

      <main className="workspace">
        <section className="content-panel">
          {!files.length ? (
            <div className="drop-zone">
              <div className="drop-mark">+</div>
              <h2>Drop images or folders here</h2>
              <p>JPG, PNG, WebP and TIFF files are inspected locally before they enter the queue.</p>
              <button onClick={addFiles}>Select images</button>
            </div>
          ) : (
            <ImageTable
              files={files}
              selectedId={selectedFile?.id}
              onSelect={setSelectedId}
              onRemove={(id) => setFiles((current) => current.filter((file) => file.id !== id))}
              onOpenFolder={(folderPath) => api.openFolder(folderPath)}
            />
          )}
        </section>

        <aside className="preview-panel">
          <div className="panel-heading">
            <h2>Preview</h2>
            <div className="zoom-controls">
              <button onClick={() => setZoom((value) => Math.max(50, value - 25))}>-</button>
              <span>{zoom}%</span>
              <button onClick={() => setZoom((value) => Math.min(200, value + 25))}>+</button>
            </div>
          </div>
          {selectedFile ? (
            <>
              <div className="preview-grid" style={{ ['--zoom' as string]: zoom / 100 }}>
                <PreviewImage label="Original" src={preview?.originalUrl} />
                <PreviewImage label="Optimized" src={preview?.optimizedUrl} />
              </div>
              <div className="preview-stats">
                <span>{bytesToHuman(selectedFile.originalSize)}</span>
                <span>{preview?.optimizedSize ? bytesToHuman(preview.optimizedSize) : 'Pending'}</span>
                <span>Quality {settings.quality}</span>
              </div>
              {preview?.error && <p className="error-text">{preview.error}</p>}
            </>
          ) : (
            <p className="muted">Select an image to generate a local preview.</p>
          )}
        </aside>

        <SettingsSidebar settings={settings} onChange={updateSettings} onPreset={applyPreset} onChooseFolder={chooseCustomFolder} />
      </main>

      <footer className="actionbar">
        <div className="summary">
          <strong>{files.length} files</strong>
          <span>Original {bytesToHuman(totals.original)}</span>
          <span>Optimized {bytesToHuman(totals.optimized)}</span>
          <span>Saved {bytesToHuman(totals.saved)} ({totals.percent}%)</span>
          <span>{totals.done} done</span>
          <span>{totals.failed} failed</span>
        </div>
        <div className="progress-wrap">
          <div className="progress-track"><div style={{ width: `${progressPercent}%` }} /></div>
          <span>{progress.processed}/{progress.total || files.length}</span>
        </div>
        <div className="actions">
          <button onClick={retryFailed} disabled={isProcessing || !files.some((file) => file.status === 'error')}>Retry failed</button>
          <button onClick={removeCompleted} disabled={isProcessing || !files.some((file) => file.status === 'success')}>Remove completed</button>
          {isProcessing ? (
            <button className="danger" onClick={() => api.cancelProcessing()}>Cancel</button>
          ) : (
            <button className="primary" onClick={startProcessing} disabled={!files.length}>Optimize images</button>
          )}
        </div>
      </footer>
    </div>
  );
}

function ImageTable({ files, selectedId, onSelect, onRemove, onOpenFolder }: {
  files: ImageFileRecord[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onOpenFolder: (folderPath: string) => void;
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Folder</th>
            <th>Format</th>
            <th>Dimensions</th>
            <th>Original</th>
            <th>Status</th>
            <th>Optimized</th>
            <th>Saved</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {files.map((file) => (
            <tr key={file.id} className={selectedId === file.id ? 'selected' : ''} onClick={() => onSelect(file.id)}>
              <td><strong>{file.fileName}</strong>{file.error && <small>{file.error}</small>}</td>
              <td title={file.parentFolder}>{file.parentFolder}</td>
              <td>{file.format}</td>
              <td>{file.width} x {file.height}</td>
              <td>{bytesToHuman(file.originalSize)}</td>
              <td><span className={`status ${file.status}`}>{file.status}</span></td>
              <td>{file.optimizedSize ? bytesToHuman(file.optimizedSize) : '-'}</td>
              <td>{file.optimizedSize ? `${savedPercent(file.originalSize, file.optimizedSize)}%` : '-'}</td>
              <td>
                <div className="row-actions">
                  {file.outputPath && <button onClick={(event) => { event.stopPropagation(); onOpenFolder(parentPath(file.outputPath!)); }}>Open</button>}
                  <button className="icon-button" onClick={(event) => { event.stopPropagation(); onRemove(file.id); }}>x</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PreviewImage({ label, src }: { label: string; src?: string }) {
  return (
    <div className="preview-box">
      <span>{label}</span>
      {src ? <img src={src} alt={`${label} preview`} /> : <div className="preview-empty">No preview</div>}
    </div>
  );
}

function SettingsSidebar({ settings, onChange, onPreset, onChooseFolder }: {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  onPreset: (presetId: PresetId) => void;
  onChooseFolder: () => void;
}) {
  return (
    <aside className="settings-panel">
      <h2>Settings</h2>
      <label>
        Preset
        <select value={settings.selectedPreset} onChange={(event) => onPreset(event.target.value as PresetId)}>
          {Object.entries(presets).map(([id, preset]) => <option key={id} value={id}>{preset.label}</option>)}
          <option value="custom">Custom</option>
        </select>
      </label>
      <label>
        Output format
        <select value={settings.outputFormat} onChange={(event) => onChange({ outputFormat: event.target.value as AppSettings['outputFormat'] })}>
          <option value="webp">WebP</option>
          <option value="jpeg">JPEG</option>
          <option value="png">PNG</option>
          <option value="avif">AVIF</option>
        </select>
      </label>
      <label>
        Quality <span>{settings.quality}</span>
        <input type="range" min="1" max="100" value={settings.quality} onChange={(event) => onChange({ quality: Number(event.target.value) })} />
      </label>
      <div className="split-fields">
        <label>
          Max width
          <input type="number" min="1" value={settings.resize.maxWidth ?? ''} onChange={(event) => onChange({ resize: { ...settings.resize, maxWidth: Number(event.target.value) || undefined } })} />
        </label>
        <label>
          Max height
          <input type="number" min="1" value={settings.resize.maxHeight ?? ''} onChange={(event) => onChange({ resize: { ...settings.resize, maxHeight: Number(event.target.value) || undefined } })} />
        </label>
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={settings.removeMetadata} onChange={(event) => onChange({ removeMetadata: event.target.checked })} />
        Remove metadata
      </label>
      <label>
        Output location
        <select value={settings.outputLocationMode} onChange={(event) => onChange({ outputLocationMode: event.target.value as AppSettings['outputLocationMode'] })}>
          <option value="next-to-original">Next to original</option>
          <option value="subfolder">Optimized subfolder</option>
          <option value="custom">Custom folder</option>
        </select>
      </label>
      {settings.outputLocationMode === 'custom' && (
        <button onClick={onChooseFolder}>{settings.customOutputFolder ? `Folder: ${baseName(settings.customOutputFolder)}` : 'Choose output folder'}</button>
      )}
      <label className="checkbox">
        <input type="checkbox" checked={settings.preserveFolderStructure} onChange={(event) => onChange({ preserveFolderStructure: event.target.checked })} />
        Preserve subfolders
      </label>
      <label>
        Filename conflicts
        <select value={settings.conflictBehavior} onChange={(event) => onChange({ conflictBehavior: event.target.value as AppSettings['conflictBehavior'] })}>
          <option value="append">Append -optimized</option>
          <option value="skip">Skip</option>
          <option value="overwrite">Overwrite</option>
        </select>
      </label>
    </aside>
  );
}

function baseName(value: string): string {
  const normalized = value.replace(/\\/g, '/');
  return normalized.slice(normalized.lastIndexOf('/') + 1);
}

function parentPath(value: string): string {
  const normalized = value.replace(/\\/g, '/');
  return normalized.slice(0, normalized.lastIndexOf('/')) || value;
}
