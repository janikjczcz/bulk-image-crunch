const fs = require('node:fs');
const path = require('node:path');

const sourceDir = path.join(process.cwd(), 'dist-cjs', 'preload');
const targetDir = path.join(process.cwd(), 'dist', 'preload');

fs.rmSync(targetDir, { recursive: true, force: true });
fs.mkdirSync(targetDir, { recursive: true });
for (const fileName of fs.readdirSync(sourceDir)) {
  const source = path.join(sourceDir, fileName);
  const targetName = fileName.endsWith('.js') ? fileName.replace(/\.js$/, '.cjs') : fileName;
  fs.copyFileSync(source, path.join(targetDir, targetName));
}
fs.rmSync(path.join(process.cwd(), 'dist-cjs'), { recursive: true, force: true });
