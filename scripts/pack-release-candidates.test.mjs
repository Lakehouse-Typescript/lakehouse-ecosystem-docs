import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { packages } from './release-train.mjs';

const execute = promisify(execFile);
const pack = fileURLToPath(new URL('./pack-release-candidates.mjs', import.meta.url));

test('packs isolated copies and leaves sibling worktrees untouched', { timeout: 180_000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'candidate-pack-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = join(root, 'source');
  const output = join(root, 'archives');
  for (const name of packages) {
    const directory = join(source, name);
    await mkdir(join(directory, 'node_modules'), { recursive: true });
    const manifest = {
      name, version: '1.0.0', scripts: { prepack: 'node build.mjs' },
      exports: { '.': './index.mjs', './package.json': './package.json' },
    };
    await Promise.all([
      writeFile(join(directory, 'package.json'), JSON.stringify(manifest)),
      writeFile(join(directory, 'package-lock.json'), JSON.stringify({
        name, version: '1.0.0', lockfileVersion: 3,
        packages: { '': { name, version: '1.0.0' } },
      })),
      writeFile(join(directory, 'README.md'), `# ${name}\n`),
      writeFile(join(directory, 'index.mjs'), 'export const ready = true;\n'),
      writeFile(join(directory, 'build.mjs'), "import { writeFileSync } from 'node:fs'; writeFileSync('built.txt', 'built');\n"),
      writeFile(join(directory, '.env'), 'LOCAL_ONLY=example\n'),
      writeFile(join(directory, 'node_modules', 'keep'), 'keep'),
    ]);
  }
  const env = {
    ...process.env, npm_config_offline: 'true',
    npm_config_cache: join(root, 'npm-cache'), npm_config_update_notifier: 'false',
  };
  await execute(process.execPath, [pack, source, output], { env, timeout: 150_000 });
  assert.equal((await readdir(output)).length, packages.length);
  for (const name of packages) {
    await access(join(source, name, 'node_modules', 'keep'));
    await assert.rejects(access(join(source, name, 'built.txt')));
    const { stdout } = await execute('tar', ['-tzf', join(output, `${name}-1.0.0.tgz`)]);
    assert.match(stdout, /package\/built\.txt/u);
    assert.doesNotMatch(stdout, /package\/\.env/u);
  }
  await assert.rejects(execute(process.execPath, [pack, source, output], { env }), /must be empty/u);
  const checker = fileURLToPath(new URL('./check-package-set.mjs', import.meta.url));
  const { stdout } = await execute(process.execPath, [
    checker, '--entry', 'iceberg-typescript/package.json', join(output, 'iceberg-typescript-1.0.0.tgz'),
  ], { env });
  assert.match(stdout, /PASS iceberg-typescript, iceberg-typescript\/package\.json/u);
});
