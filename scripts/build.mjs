import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const source = new URL('../demo/', import.meta.url);
const dist = new URL('../dist/', import.meta.url);
const html = await readFile(new URL('index.html', source), 'utf8');
const css = await readFile(new URL('style.css', source), 'utf8');
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('app.mjs', source))],
  bundle: true,
  format: 'iife',
  write: false
});
await mkdir(dist, { recursive: true });
await writeFile(new URL('index.html', dist), html
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>\n' + css + '\n</style>')
  .replace('<script type="module" src="./app.mjs"></script>', () => '<script>\n' + bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') + '</script>'));
console.log('Built dist/index.html');
