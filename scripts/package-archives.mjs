import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { publicTypeEntries, publicTypePeers } from './public-types.mjs';

export function readPackageArchives(paths, allTypes = false) {
  const archives = new Map();
  const manifests = new Map();
  const typeEntries = new Map();
  const typePeers = new Map();
  for (const file of paths) {
    const path = resolve(file);
    const manifest = JSON.parse(execFileSync('tar', ['-xOzf', path, 'package/package.json']));
    const { name } = manifest;
    if (!name || archives.has(name)) throw new Error(`Missing or duplicate package name in ${file}`);
    archives.set(name, 'file:' + path);
    manifests.set(name, manifest);
    if (allTypes) {
      const files = execFileSync('tar', ['-tzf', path], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
        .split('\n').map(file => file.replace(/^package\//, './'));
      typeEntries.set(name, publicTypeEntries(manifest, files));
      const declarations = files.filter(file => /\.d\.[cm]?ts$/.test(file));
      if (manifest.peerDependenciesMeta && declarations.length) {
        const declarationPaths = declarations.map(file => 'package/' + file.slice(2));
        const source = execFileSync('tar', ['-xOzf', path, '--', ...declarationPaths], {
          encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
        });
        typePeers.set(name, publicTypePeers(manifest, source));
      }
    }
  }
  return { archives, manifests, typeEntries, typePeers };
}
