import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('follow demo aliases and check source against README without running the demo', t => {
  const root = mkdtempSync(join(tmpdir(), 'demo-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, 'sample');
  mkdirSync(join(dir, '.git'), { recursive: true });
  mkdirSync(join(dir, 'examples'));
  const check = () => spawnSync(process.execPath, [
    fileURLToPath(new URL('check.mjs', import.meta.url)), '--workspace', root,
  ], { encoding: 'utf8' });
  const scripts = { demo: 'npm run example', example: 'node examples/quickstart.mjs' };
  const manifest = join(dir, 'package.json');
  writeFileSync(manifest, JSON.stringify({ scripts }));
  writeFileSync(join(dir, 'README.md'), '[local example](examples/quickstart.mjs)\n\n```js\nprocess.exit(42);\n```\n');
  const guide = join(root, 'guide');
  mkdirSync(join(guide, '.git'), { recursive: true });
  writeFileSync(join(guide, 'package.json'), '{}');
  writeFileSync(join(guide, 'README.md'), 'In the other checkout, run `npm run demo`.');
  const source = join(dir, 'examples/quickstart.mjs');
  assert.match(check().stderr, /Check the example path/u);
  writeFileSync(source, 'process.exit(42);\r\n');
  assert.equal(check().status, 0);
  writeFileSync(join(guide, 'README.md'), '```sh\nnpm run demo\n```');
  assert.match(check().stderr, /Add a demo script/u);
  rmSync(guide, { recursive: true });
  writeFileSync(source, 'process.exit(43);');
  const drift = check();
  assert.equal(drift.status, 1);
  assert.match(drift.stderr, /in sync/u);
  writeFileSync(manifest, JSON.stringify({ scripts: { demo: 'npm run example' } }));
  assert.match(check().stderr, /referenced npm script/u);
});
