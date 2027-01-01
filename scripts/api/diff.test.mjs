import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('compare re-exports, signatures and wildcard entry points', t => {
  const root = mkdtempSync(join(tmpdir(), 'api-diff-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const paths = ['before', 'after'].map((name, i) => {
    const dir = join(root, name);
    mkdirSync(join(dir, 'modules'), { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({
      name: 'sample', type: 'module', version: '0.' + i + '.0',
      exports: { '.': './index.js', './runtime/*': './modules/*.js', './modules/*': { types: './modules/*.d.ts' } },
    }));
    writeFileSync(join(dir, 'index.d.ts'), "export * from './api.js';");
    writeFileSync(join(dir, 'api.d.ts'), i
      ? 'export declare function read(id: string): void; export type New = string;'
      : 'export declare function read(id: number): void; export type Old = string;');
    writeFileSync(join(dir, 'modules/util.d.ts'), '/** ' + name + ' */ export type Value = string;');
    if (i) {
      writeFileSync(join(dir, 'modules/extra.js'), 'export {};');
      writeFileSync(join(dir, 'modules/extra.d.ts'), 'export type Extra = number;');
    }
    return dir;
  });
  const result = execFileSync(process.execPath, [fileURLToPath(new URL('diff.mjs', import.meta.url)), ...paths], { encoding: 'utf8' });
  assert.match(result, /### Added[\s\S]*sample \/ New[\s\S]*sample\/modules\/extra \/ Extra/u);
  assert.match(result, /### Changed\n\n- `sample \/ read`/u);
  assert.match(result, /### Removed\n\n- `sample \/ Old`/u);
  assert.match(result, /sample\/runtime\/extra \/ Extra/u);
  assert.doesNotMatch(result, /Value/u);
});
