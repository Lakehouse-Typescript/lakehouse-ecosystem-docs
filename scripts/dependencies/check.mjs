import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import semver from 'semver';

const { values } = parseArgs({
  options: { workspace: { type: 'string', default: '..' }, help: { type: 'boolean', short: 'h' } },
});
if (values.help) {
  console.log('Usage: npm run check:dependencies -- [--workspace DIR]\nCheck local package versions, lower bounds and npm lockfiles offline.');
  process.exit(0);
}

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const packages = new Map();
const problems = [];
for (const entry of readdirSync(values.workspace, { withFileTypes: true })) {
  const dir = join(values.workspace, entry.name);
  if (!entry.isDirectory() || entry.name.startsWith('.') || !existsSync(join(dir, '.git'))) {
    continue;
  }
  const file = join(dir, 'package.json');
  if (!existsSync(file)) {
    continue;
  }
  const manifest = read(file);
  if (!manifest.name || manifest.private) {
    continue;
  }
  const previous = packages.get(manifest.name);
  if (previous) {
    // Prefer the primary checkout when a second worktree holds a baseline.
    if (entry.name !== manifest.name && previous.folder === manifest.name) {
      continue;
    }
    if (entry.name !== manifest.name) {
      problems.push(`Choose one checkout for ${manifest.name}: ${previous.dir}, ${dir}`);
    }
  }
  packages.set(manifest.name, { manifest, dir, folder: entry.name });
}
if (!packages.size) {
  problems.push('Choose a workspace containing npm package checkouts.');
}

let siblings = 0;
let locked = 0;
function checkPackage(name, { manifest, dir }) {
  const file = join(dir, 'package-lock.json');
  const lock = existsSync(file) ? read(file).packages : undefined;
  for (const section of ['dependencies', 'optionalDependencies', 'peerDependencies', 'devDependencies']) {
    const declared = manifest[section] ?? {};
    const root = lock?.['']?.[section] ?? {};
    for (const id of new Set([...Object.keys(declared), ...Object.keys(root)])) {
      const range = declared[id];
      const label = `${name} ${section}.${id}`;
      if (lock?.[''] && root[id] !== range) {
        problems.push(`${label}: refresh package-lock.json`);
      }
      if (!range) {
        continue;
      }
      const sibling = packages.get(id);
      if (sibling && section !== 'devDependencies') {
        siblings++;
        if (!/^>=\s*\d+(?:\.\d+){0,2}$/u.test(range) || !semver.validRange(range)) {
          problems.push(`${label}: use a single lower bound in place of ${range}`);
        } else if (!semver.satisfies(sibling.manifest.version, range)) {
          problems.push(`${label}: local version ${sibling.manifest.version} needs to satisfy ${range}`);
        }
      }
      const version = lock?.[`node_modules/${id}`]?.version;
      if (version && semver.validRange(range)) {
        locked++;
        if (!semver.satisfies(version, range)) {
          problems.push(`${label}: locked version ${version} needs to satisfy ${range}`);
        }
      }
    }
  }
}
for (const [name, info] of packages) {
  checkPackage(name, info);
}
console.log(`Checked ${packages.size} packages, ${siblings} sibling ranges and ${locked} locked versions.`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
