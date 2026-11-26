import { readFile } from 'node:fs/promises';
import { auditManifest } from './engine.mjs';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('Usage: node audit.mjs <manifest.json> [--fail-on-overlap]');
} else {
  try {
    const [file, ...flags] = args;
    if (!file || file.startsWith('--') || flags.length > 1 || flags.some(arg => arg !== '--fail-on-overlap')) {
      throw new Error('Usage: node audit.mjs <manifest.json> [--fail-on-overlap]');
    }
    const data = JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
    const report = auditManifest(data);
    console.log(JSON.stringify(report, null, 2));
    if (flags.length && (report.overlap.groups.length || report.overlap.exactHashes.length)) {
      process.exitCode = 2;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
