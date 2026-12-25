import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  options: { individual: { type: 'boolean' }, types: { type: 'boolean' } },
  allowPositionals: true,
});
if (!positionals.length) throw new Error('Pass one or more npm package tarballs');
const archives = new Map();
for (const file of positionals) {
  const path = resolve(file);
  const { name } = JSON.parse(execFileSync('tar', ['-xOzf', path, 'package/package.json']));
  if (!name || archives.has(name)) throw new Error(`Missing or duplicate package name in ${file}`);
  archives.set(name, 'file:' + path);
}

function check(dependencies) {
  const cwd = mkdtempSync(join(tmpdir(), 'lakehouse-consumer-'));
  const names = Object.keys(dependencies);
  const run = (command, args, stdout = 'ignore') => execFileSync(command, args, {
    cwd, stdio: ['ignore', stdout, 'inherit'], timeout: 600_000,
  });
  const npm = (...args) => process.env.npm_execpath
    ? run(process.execPath, [process.env.npm_execpath, ...args])
    : run('npm', args);
  try {
    const devDependencies = values.types ? { typescript: 'latest', '@types/node': 'latest' } : {};
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({
      private: true, type: 'module', dependencies, devDependencies,
    }));
    npm('install', '--strict-peer-deps', '--legacy-peer-deps=false', '--force=false',
      '--include=dev', '--package-lock=true', '--no-audit', '--no-fund');
    npm('ls', '--all');
    const { packages } = JSON.parse(readFileSync(join(cwd, 'package-lock.json'), 'utf8'));
    for (const path of Object.keys(packages)) {
      const name = path.split('node_modules/').at(-1);
      if (Object.hasOwn(dependencies, name) && path !== 'node_modules/' + name) {
        throw new Error(`Found a second copy of ${name} at ${path}`);
      }
    }
    for (const name of names) {
      run(process.execPath, ['--input-type=module', '-e',
        'await import(process.argv[1]); process.exit(0)', name]);
    }
    if (values.types) {
      writeFileSync(join(cwd, 'consumer.mts'), names.map((name, i) =>
        `import * as pkg${i} from ${JSON.stringify(name)}; void pkg${i};`).join('\n'));
      run(process.execPath, [
        join(cwd, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict',
        '--module', 'nodenext', '--target', 'es2023', '--types', 'node', 'consumer.mts',
      ], 'inherit');
    }
    if (['spark-typescript', 'spark-sql', 'delta-typescript', 'xtable-typescript',
      'iceberg-typescript'].every(name => Object.hasOwn(dependencies, name))) {
      copyFileSync(new URL('./check-table-roundtrip.mjs', import.meta.url), join(cwd, 'tables.mjs'));
      run(process.execPath, ['tables.mjs']);
      console.log('PASS Delta, Spark and Iceberg row checks');
    }
    console.log('PASS', names.join(', '));
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

if (values.individual) {
  for (const [name, archive] of archives) check({ [name]: archive });
}
if (!values.individual || archives.size > 1) check(Object.fromEntries(archives));
