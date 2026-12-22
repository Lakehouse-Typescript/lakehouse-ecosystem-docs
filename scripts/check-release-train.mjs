import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import {
  documentedInstall, latestInstall, packages, readmeInstalls, siblings,
  verifyLatestSiblings,
} from './release-train.mjs';

const execute = promisify(execFile);
const { values } = parseArgs({ options: { 'candidate-dir': { type: 'string' } } });
const npmPath = process.env.npm_execpath;
const options = { maxBuffer: 32 * 1024 * 1024 };
function npm(args, cwd) {
  return npmPath
    ? execute(process.execPath, [npmPath, ...args], { ...options, cwd })
    : execute('npm', args, { ...options, cwd });
}

async function limitedMap(items, limit, action) {
  let index = 0;
  let failure;
  const results = new Array(items.length);
  await Promise.all(Array.from({ length: limit }, async () => {
    while (!failure && index < items.length) {
      const current = index++;
      try {
        results[current] = await action(items[current], current);
      } catch (error) {
        failure ??= error;
      }
    }
  }));
  if (failure) throw failure;
  return results;
}

async function readArchive(archive) {
  const tar = (args) => execute('tar', args, options);
  const listing = (await tar(['-tzf', archive])).stdout.split('\n');
  const readme = listing.find((path) => /^package\/readme\.md$/iu.test(path));
  if (!readme) throw new Error(`${archive} has no README.md`);
  const extract = async (path) => (await tar(['-xOzf', archive, path])).stdout;
  const manifest = JSON.parse(await extract('package/package.json'));
  return { manifest, readme: await extract(readme), archive };
}

async function readPackage(name, version, directory) {
  const { stdout } = await npm([
    'pack', `${name}@${version}`, '--ignore-scripts', '--silent',
    '--pack-destination', directory,
  ], directory);
  const archive = join(directory, stdout.trim().split('\n').at(-1));
  const result = await readArchive(archive);
  const { manifest } = result;
  if (manifest.name !== name || manifest.version !== version) {
    throw new Error(`Unexpected archive for ${name}@${version}`);
  }
  return result;
}

async function readCandidates(directory) {
  const candidates = {};
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries.filter((item) => item.isFile() && item.name.endsWith('.tgz'))) {
    const candidate = await readArchive(join(directory, entry.name));
    const { name } = candidate.manifest;
    if (!packages.includes(name) || candidates[name]) {
      throw new Error(`Unexpected or duplicate candidate ${name}`);
    }
    candidates[name] = candidate;
  }
  for (const name of packages) {
    if (!candidates[name]) throw new Error(`Missing candidate archive for ${name}`);
  }
  return candidates;
}

async function installCase(directory, specifiers, roots, versions, integrities) {
  await mkdir(directory);
  await writeFile(join(directory, 'package.json'), '{"private":true}\n');
  await npm([
    'install', '--strict-peer-deps', '--legacy-peer-deps=false', '--force=false',
    '--prefer-online', `--package-lock=${Boolean(integrities)}`, '--no-audit', '--no-fund',
    ...specifiers,
  ], directory);
  await npm(['ls', '--all', '--json'], directory);
  if (roots) verifyLatestSiblings(directory, roots, versions, integrities);
}

const directory = await mkdtemp(join(tmpdir(), 'lakehouse-release-train-'));
try {
  const candidates = values['candidate-dir']
    ? await readCandidates(resolve(values['candidate-dir'])) : {};
  const archives = Object.fromEntries(Object.entries(candidates).map(
    ([name, { archive }]) => [name, archive],
  ));
  const integrities = Object.keys(archives).length ? Object.fromEntries(
    await Promise.all(Object.entries(archives).map(async ([name, archive]) => [
      name, `sha512-${createHash('sha512').update(await readFile(archive)).digest('base64')}`,
    ])),
  ) : undefined;
  const versions = Object.fromEntries(await limitedMap([...siblings], 3, async (name) => {
    if (candidates[name]) return [name, candidates[name].manifest.version];
    const { stdout } = await npm(['view', `${name}@latest`, 'version', '--json', '--prefer-online'], directory);
    const version = JSON.parse(stdout);
    if (typeof version !== 'string') throw new Error(`Missing latest version for ${name}`);
    return [name, version];
  }));
  const releases = await limitedMap(packages, 3, (name) =>
    candidates[name] ?? readPackage(name, versions[name], directory));
  const cases = [];
  for (const { manifest, readme } of releases) {
    const examples = readmeInstalls(readme);
    if (!examples.length) {
      examples.push({ line: 0, command: '', specifiers: [] });
    }
    for (const example of examples) {
      const documented = documentedInstall(example, versions, archives);
      const latest = latestInstall(example, manifest, versions, archives);
      const roots = [...new Set([
        manifest.name,
        ...example.specifiers.map(({ name }) => name).filter((name) => siblings.has(name)),
      ])];
      const label = `${manifest.name}@${manifest.version} README` +
        (example.line ? `:${example.line} ${example.command}` : ' (no npm install example)');
      if (documented.length && JSON.stringify(documented) !== JSON.stringify(latest)) {
        cases.push({ label: label + ' [documented]', specifiers: documented });
      }
      const mode = integrities ? 'candidate siblings' : 'latest siblings';
      cases.push({ label: `${label} [${mode}]`, specifiers: latest, roots });
    }
  }
  const results = await limitedMap(cases, 2, async (entry, index) => {
    try {
      await installCase(join(directory, `consumer-${index}`), entry.specifiers, entry.roots, versions, integrities);
      console.log(`PASS ${entry.label}`);
      return true;
    } catch (error) {
      console.error(`FAIL ${entry.label}\n${String(error.stderr || error.message).slice(-3000)}`);
      return false;
    }
  });
  console.log(`${results.filter(Boolean).length}/${results.length} release-train checks passed`);
  if (results.includes(false)) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  if (error.stderr) console.error(String(error.stderr).slice(-3000));
  process.exitCode = 1;
} finally {
  await rm(directory, { recursive: true, force: true });
}
