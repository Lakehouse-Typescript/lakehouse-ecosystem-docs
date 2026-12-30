import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, rm, stat, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';
import { parseArgs, promisify } from 'node:util';

const execute = promisify(execFile);
const usage = `Usage: npm run check:cli -- [options] [package-directory | executable ...]

Check help, version, and invalid options in each trusted local build.
Package directories exercise every command name in package.json.

Options:
  --workspace DIR  Discover npm commands in visible Git checkouts under DIR
  --list           Read command names and entry points from package manifests
  --filter TEXT    Match part of a command or package name, ignoring case
  -h, --help       Show this help

Examples:
  npm run check:cli -- --workspace .. --list --filter parquet
  npm run check:cli -- --workspace ..
  npm run check:cli -- ../iceberg-typescript ../tableflow
  npm run check:cli -- ../clickhouse-typescript/dist/main.js`;

async function commands(path, discover = false) {
  if (!discover && !(await stat(path)).isDirectory()) return [{ name: basename(path), file: path }];
  let pkg;
  try {
    if (discover && !(await stat(join(path, '.git'))).isDirectory()) return [];
    pkg = JSON.parse(await readFile(join(path, 'package.json'), 'utf8'));
  } catch (error) {
    if (discover && error.code === 'ENOENT') return [];
    throw error;
  }
  const bins = typeof pkg.bin === 'string' ? { [pkg.name.split('/').at(-1)]: pkg.bin } : pkg.bin;
  if (!bins || !Object.keys(bins).length) {
    if (discover) return [];
    throw new Error(`${path} has no bin entries`);
  }
  return Object.entries(bins).map(([name, target]) => {
    if (!name || name === '.' || name === '..' || basename(name) !== name) {
      throw new Error(`Invalid command name: ${name}`);
    }
    return { name, file: resolve(path, target), packageName: pkg.name, alias: true };
  });
}

async function check({ name, file, alias }) {
  const root = await mkdtemp(join(tmpdir(), 'cli-check-'));
  try {
    const cwd = join(root, 'work');
    const home = join(root, 'home');
    const temp = join(root, 'tmp');
    const bin = join(root, 'bin');
    await Promise.all([cwd, home, temp, bin].map(path => mkdir(path)));
    // Real command names matter for programs that dispatch on argv[1].
    const entry = alias ? join(bin, name) : file;
    if (alias) await symlink(file, entry);
    const node = alias || /\.[cm]?js$/u.test(file);
    const env = {
      HOME: home, TMPDIR: temp, XDG_CACHE_HOME: join(temp, 'cache'),
      PATH: process.env.PATH, LANG: 'C.UTF-8', NO_COLOR: '1',
    };
    if (process.env.DOTNET_ROOT) env.DOTNET_ROOT = process.env.DOTNET_ROOT;
    async function run(flag, invalid = false) {
      const args = node ? [entry, flag] : [flag];
      const command = node ? process.execPath : entry;
      // Keep stdin open to catch commands that wait for input before processing flags.
      const task = execute(command, args, { cwd, env, timeout: 30_000, killSignal: 'SIGKILL' });
      const result = await task.catch(error => {
        if (typeof error.code !== 'number' || error.signal) throw error;
        return error;
      });
      const { stdout, stderr, code = 0 } = result;
      for (const directory of [cwd, home]) {
        const files = await readdir(directory);
        if (files.length) throw new Error(`${flag} created ${files.join(', ')} in ${basename(directory)}`);
      }
      if (invalid) {
        if (!code || stdout || !stderr.trim() || /\n\s+at /u.test(stderr)) {
          throw new Error(`${flag} expected an error on stderr and nonzero exit (got ${code})`);
        }
      } else if (code || stderr || !stdout.trim()) {
        throw new Error(`${flag} exited ${code}: ${stderr.trim().slice(0, 300) || 'empty stdout'}`);
      }
      return stdout;
    }

    const help = await run('--help');
    if (help !== await run('-h')) throw new Error('-h and --help differ');
    const syntax = help.split(/\busage\s*:/iu)[1]?.trimStart().split(/\n\s*\n/u)[0];
    if (!syntax) {
      throw new Error('Help needs a usage line');
    }
    if (alias && !syntax.split(/[\s,]+/u).includes(name)) {
      throw new Error(`Usage should include the invoked command name "${name}"`);
    }
    for (const flag of ['--help', '--version']) {
      if (!help.includes(flag)) throw new Error(`Help omits ${flag}`);
    }
    const version = await run('--version');
    if (!/\d+\.\d+/u.test(version) || version === help) throw new Error('Expected a version number');
    await run('--unknown-cli-option', true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function main(args) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      workspace: { type: 'string' },
      list: { type: 'boolean' },
      filter: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (!args.length || values.help) {
    console.log(usage);
    if (!args.length) process.exitCode = 1;
    return;
  }
  const filter = values.filter?.trim().toLowerCase();
  if (filter === '') {
    throw new Error('Pass part of a command or package name to --filter.');
  }
  const paths = new Map(positionals.map(path => [resolve(path), false]));
  if (values.workspace) {
    for (const entry of await readdir(values.workspace, { withFileTypes: true })) {
      const path = resolve(values.workspace, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && !paths.has(path)) paths.set(path, true);
    }
  }
  const entries = await Promise.all(Array.from(paths, ([path, discover]) => commands(path, discover)));
  const targets = entries.flat().filter(({ name, packageName }) =>
    !filter || name.toLowerCase().includes(filter) || packageName?.toLowerCase().includes(filter),
  );
  if (!targets.length) {
    if (filter) {
      throw new Error(`No commands match "${filter}". Run with --list to see available names.`);
    }
    throw new Error('Pass --workspace DIR, a package directory or an executable');
  }
  if (values.list) {
    console.log('Command\tPackage\tEntry point');
    for (const { name, packageName, file } of targets.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
      console.log([name, packageName ?? '-', relative(process.cwd(), file)].join('\t'));
    }
    return;
  }
  let passed = 0;
  const queue = targets.values();
  async function worker() {
    for (const target of queue) {
      try {
        await check(target);
        passed++;
      } catch (error) {
        console.error(`${target.name}: ${error.message}`);
        process.exitCode = 1;
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(`${passed}/${targets.length} command names passed`);
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
