import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('check local lower bounds, optional peers and lockfile drift', t => {
  const workspace = mkdtempSync(join(tmpdir(), 'dependency-check-'));
  t.after(() => rmSync(workspace, { recursive: true, force: true }));
  function add(name, fields) {
    mkdirSync(join(workspace, name, '.git'), { recursive: true });
    writeFileSync(join(workspace, name, 'package.json'), JSON.stringify({ name, ...fields }));
  }
  const check = () => spawnSync(process.execPath, [
    fileURLToPath(new URL('check.mjs', import.meta.url)), '--workspace', workspace,
  ], { encoding: 'utf8' });
  add('storage', { version: '0.10.0' });
  add('reader', { peerDependencies: { storage: '>=0.9' }, peerDependenciesMeta: { storage: { optional: true } } });
  assert.equal(check().status, 0);
  add('reader', { dependencies: { storage: '^0.10' } });
  assert.match(check().stderr, /single lower bound/u);
  add('reader', { dependencies: { storage: '>=0.11' } });
  assert.match(check().stderr, /local version 0.10.0/u);
  add('reader', { dependencies: { storage: '>=0.9' } });
  writeFileSync(join(workspace, 'reader', 'package-lock.json'), JSON.stringify({
    packages: { '': { dependencies: { storage: '>=0.8' } }, 'node_modules/storage': { version: '0.8.0' } },
  }));
  const result = check();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /refresh package-lock.json/u);
  assert.match(result.stderr, /locked version 0.8.0/u);
});
