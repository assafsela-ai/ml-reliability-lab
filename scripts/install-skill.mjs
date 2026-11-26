import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../skills/vision-data-audit/', import.meta.url));
const [project = process.cwd(), ...extra] = process.argv.slice(2);
const targets = ['.agents', '.claude'].map(directory => resolve(project, directory, 'skills', 'vision-data-audit'));
const files = ['SKILL.md', 'references/manifest.md', 'scripts/audit.mjs', 'scripts/engine.mjs'];

try {
  if (extra.length || project.startsWith('--')) throw new Error('Usage: npm run install:skill -- [path-to-project]');
  const payload = await Promise.all(files.map(file => readFile(join(source, file))));
  const existing = await Promise.all(targets.map(async target => {
    try {
      await readdir(target);
    } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
    const installed = await Promise.all(files.map(file => readFile(join(target, file)).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    })));
    if (!installed.every((content, index) => content?.equals(payload[index]))) {
      throw new Error('A different or incomplete skill already exists at ' + target + '. Move it before installing.');
    }
    return true;
  }));
  for (const [index, target] of targets.entries()) {
    if (!existing[index]) {
      await mkdir(dirname(target), { recursive: true });
      await mkdir(target);
      for (const [fileIndex, file] of files.entries()) {
        const destination = join(target, file);
        await mkdir(dirname(destination), { recursive: true });
        await writeFile(destination, payload[fileIndex], { flag: 'wx' });
      }
    }
    console.log((existing[index] ? 'Already installed: ' : 'Installed: ') + target);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
