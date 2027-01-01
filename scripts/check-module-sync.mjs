import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { synchronous } = JSON.parse(readFileSync(new URL('./imports.json', import.meta.url)));
const first = process.argv[2];
for (const name of synchronous) {
  const common = first === 'require' ? require(name) : undefined;
  const esm = await import(name);
  const loaded = common ?? require(name);
  for (const key of Object.keys(esm)) {
    assert.ok(Object.hasOwn(loaded, key), name + ' is missing ' + key);
    assert.equal(loaded[key], esm[key], name + ' has separate instances of ' + key);
  }
}
console.log('PASS', synchronous.length, 'synchronous entries with', first, 'first');
