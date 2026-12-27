import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { candidateDependencies, packages } from './release-train.mjs';

const [sourceArgument, outputArgument] = process.argv.slice(2);
if (!sourceArgument || !outputArgument) {
  throw new Error('Pass the sibling source directory and an empty output directory');
}
const source = resolve(sourceArgument);
const output = resolve(outputArgument);
await mkdir(output, { recursive: true });
if ((await readdir(output)).length) throw new Error('The output directory must be empty');

const excluded = new Set([
  '.git', 'node_modules', 'dist', 'coverage', 'release', '.benchmark', '.cache',
  '.vitepress', '.venv', '.parity-env', 'api-docs', 'review-bundle', '.npmrc',
]);
function include(path) {
  const name = basename(path);
  return !excluded.has(name) && !name.startsWith('.env') &&
    !name.endsWith('.pem') && !name.endsWith('.tgz');
}

async function npm(args, cwd) {
  const npmPath = process.env.npm_execpath;
  const child = spawn(npmPath ? process.execPath : 'npm',
    npmPath ? [npmPath, ...args] : args, { cwd, stdio: 'inherit' });
  const [code, signal] = await once(child, 'exit');
  if (code !== 0) throw new Error(`npm ${args[0]} failed (${signal ?? code}) in ${cwd}`);
}

const scratch = await mkdtemp(join(tmpdir(), 'lakehouse-candidate-build-'));
const archives = {};
try {
  for (const name of packages) {
    await cp(join(source, name), join(scratch, name), {
      recursive: true, filter: include, verbatimSymlinks: true,
    });
  }
  for (const name of packages) {
    const cwd = join(scratch, name);
    const manifest = JSON.parse(await readFile(join(cwd, 'package.json'), 'utf8'));
    if (manifest.name !== name) throw new Error(`Unexpected package in ${cwd}`);
    console.log(`Packing ${name}@${manifest.version}`);
    const dependencies = candidateDependencies(manifest);
    for (const dependency of dependencies) {
      if (!Object.hasOwn(archives, dependency)) {
        throw new Error(`Pack ${dependency} before ${name} in the release order`);
      }
    }
    await npm(['ci', '--no-audit', '--no-fund'], cwd);
    if (dependencies.length) {
      await npm([
        'install', '--no-save', '--package-lock=false', '--ignore-scripts',
        '--no-audit', '--no-fund', ...dependencies.map((dependency) => archives[dependency]),
      ], cwd);
    }
    await npm(['pack', '--silent', '--pack-destination', output], cwd);
    const archive = join(output, `${name}-${manifest.version}.tgz`);
    if (!(await stat(archive)).isFile()) throw new Error(`Missing archive ${archive}`);
    archives[name] = archive;
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}
