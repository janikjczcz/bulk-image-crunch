import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, session } from 'electron';
import { registerIpcHandlers } from './ipcHandlers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged && process.env.VITE_DEV_SERVER_URL === 'http://127.0.0.1:5173';

async function createWindow(): Promise<void> {
  const mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1000,
    minHeight: 680,
    title: 'Bulk Image Crunch',
    backgroundColor: '#f6f7f9',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  registerIpcHandlers(mainWindow);

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error(`Renderer process gone: ${details.reason}`);
  });
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedUrl) => {
    console.error(`Failed to load ${validatedUrl}: ${errorCode} ${errorDescription}`);
  });
  mainWindow.webContents.on('did-finish-load', () => {
    if (!isDev) return;
    mainWindow.webContents
      .executeJavaScript(
        `({
          text: document.body.innerText.slice(0, 160),
          elements: document.querySelectorAll('*').length
        })`
      )
      .then((snapshot: { text: string; elements: number }) => {
        console.log(`[renderer-ready] ${snapshot.elements} elements; text="${snapshot.text.replace(/\n/g, ' | ')}"`);
      })
      .catch((error) => console.error(`Renderer readiness check failed: ${error instanceof Error ? error.message : error}`));
  });

  if (isDev) {
    await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL as string);
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(async () => {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const scriptPolicy = isDev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'";
    const connectPolicy = isDev
      ? "connect-src 'self' http://127.0.0.1:5173 ws://127.0.0.1:5173"
      : "connect-src 'self'";
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          `default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self' file: data:; style-src 'self' 'unsafe-inline'; ${scriptPolicy}; ${connectPolicy}`
        ]
      }
    });
  });

  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
