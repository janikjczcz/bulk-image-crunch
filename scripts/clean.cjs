const fs = require('node:fs');
const path = require('node:path');

for (const folder of ['dist', 'dist-cjs']) {
  fs.rmSync(path.join(process.cwd(), folder), { recursive: true, force: true });
}
