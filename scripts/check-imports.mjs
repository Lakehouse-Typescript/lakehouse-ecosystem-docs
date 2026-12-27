import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { names, metadata } = JSON.parse(readFileSync(new URL('./imports.json', import.meta.url)));
for (const [name, version] of metadata) {
  const path = name + '/package.json';
  const { default: manifest } = await import(path, { with: { type: 'json' } });
  assert.equal(manifest.name, name, path);
  assert.equal(manifest.version, version, path);
  assert.deepEqual(require(path), manifest, path);
}
if (metadata.length) console.log('PASS', metadata.length, 'package versions in ESM and CommonJS');

// Use one module graph so imports exercise the same process as a combined consumer.
for (const name of names) {
  try {
    if (name.endsWith('.json')) await import(name, { with: { type: 'json' } });
    else await import(name);
  } catch (cause) {
    throw new Error('Failed to load ' + name, { cause });
  }
}

// Check identity in the consumer's module graph and reuse its loaded packages.
if (process.argv.length > 2) await import('./check-error-guards.mjs');
