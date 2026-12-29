import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('check-cli.mjs', import.meta.url));
const fixture = `
  const flag = process.argv[2];
  if (flag === '--help' || flag === '-h') console.log('Usage: demo [--help | --version]');
  else if (flag === '--version') console.log('1.2.3');
  else {
    console.error('Unknown option. Run demo --help for usage.');
    process.exitCode = 2;
  }
`;

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'cli-fixture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function add(name, bin, source = fixture) {
    const path = join(root, name);
    mkdirSync(join(path, '.git'), { recursive: true });
    writeFileSync(join(path, 'package.json'), JSON.stringify({ name, bin }));
    writeFileSync(join(path, 'cli.cjs'), source);
    return path;
  }
  const run = (...args) => spawnSync(process.execPath, [script, '--workspace', root, ...args], {
    encoding: 'utf8',
  });
  return { add, run };
}

test('discovers package commands and exercises each alias once', (t) => {
  const { add, run } = workspace(t);
  add('library');
  add('.backup', 'cli.cjs', 'throw new Error("unused")');
  add('single', 'cli.cjs');
  const path = add('tool with spaces', { demo: 'cli.cjs', 'demo-ts': 'cli.cjs' });
  const result = run(path);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /3\/3 command names passed/);
});

test('checks the invoked alias and reports stream and file regressions together', (t) => {
  const { add, run } = workspace(t);
  add('tool', { demo: 'cli.cjs', alternate: 'cli.cjs' }, `
    if (require('node:path').basename(process.argv[1]) === 'alternate') {
      require('node:fs').writeFileSync('data.sqlite', '');
    }
  ` + fixture.replace('console.error', 'console.log'));
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /alternate: --help created data.sqlite/);
  assert.match(result.stderr, /demo: --unknown-cli-option.*stderr/);
  assert.match(result.stdout, /0\/2 command names passed/);
});
