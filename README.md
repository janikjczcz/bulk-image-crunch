# Bulk Image Crunch

Bulk Image Crunch is a local-first Electron desktop app for optimizing batches of images. Images are processed on the machine with Sharp and are never uploaded to a server.

## Features

- Drag and drop files into the app.
- Add multiple images or a full folder from native dialogs.
- Convert JPG, JPEG, PNG, WebP and TIFF to WebP, JPEG, PNG or AVIF.
- Default WebP quality of 75.
- Optional max width and max height without enlarging smaller images.
- Output next to originals, in an `optimized` subfolder, or in a selected folder.
- Conflict handling: skip, overwrite or append `-optimized`.
- Controlled processing queue with concurrency of four.
- Cancel, retry failed files, remove completed files and open output folders.
- Side-by-side preview for the selected item.
- Persisted last-used settings.

## Development

Install dependencies:

```bash
npm install
```

Run the app in development:

```bash
npm run dev
```

Run checks:

```bash
npm run typecheck
npm run test
npm run build
```

## Packaging

Create a production package for the current platform:

```bash
npm run package
```

Create a macOS build:

```bash
npm run package:mac
```

Create a Windows build:

```bash
npm run package:win
```

The MVP does not configure automatic updates or code signing. Those can be added later through the `electron-builder` configuration in `package.json`.

## Security

The renderer runs with `nodeIntegration: false` and `contextIsolation: true`. Filesystem, dialog and image processing capabilities are exposed through a restricted preload API only. The app does not load remote code and applies a restrictive Content Security Policy.
