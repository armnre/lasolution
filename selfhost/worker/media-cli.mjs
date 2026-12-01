// CLI used by the website's upload endpoint: processes one uploaded file and prints the media JSON.
// Usage: node media-cli.mjs <inputFile> <outDir> <publicPrefix> [originalName] [alt]
import { readFile, rm } from 'node:fs/promises';
import { processMedia } from './media.mjs';

const [input, outDir, prefix, name = '', alt = ''] = process.argv.slice(2);
try {
  const buf = await readFile(input);
  const m = await processMedia(buf, outDir, prefix, { name, alt: alt || undefined });
  process.stdout.write(JSON.stringify({ ok: true, media: m }));
} catch (e) {
  process.stdout.write(JSON.stringify({ ok: false, error: String(e.message || e) }));
  process.exitCode = 1;
} finally {
  await rm(input, { force: true });
}
