// Follow the ESM consumer's declaration, including packages that ship .d.ts next to .js.
function target(entry) {
  if (typeof entry === 'string') {
    return entry;
  }
  if (!entry || typeof entry !== 'object') {
    return;
  }
  for (const [condition, value] of Object.entries(entry)) {
    if (['types', 'node', 'import', 'default'].includes(condition)) {
      return target(value);
    }
  }
}

/** Collect concrete TypeScript imports from an npm archive's export map. */
export function publicTypeEntries({ name, exports = {} }, files) {
  const entries = new Set([name]);
  for (const [key, entry] of Object.entries(exports ?? {})) {
    const path = target(entry);
    if (!key.startsWith('./') || !path || !/\.[cm]?[jt]s$/.test(path)) {
      continue;
    }
    if (!key.includes('*')) {
      entries.add(name + key.slice(1));
      continue;
    }
    const [prefix, suffix] = path.split('*');
    if (!suffix) {
      continue;
    }
    for (const file of files) {
      if (!file.startsWith(prefix) || !file.endsWith(suffix)) {
        continue;
      }
      const match = file.slice(prefix.length, -suffix.length);
      const subpath = key.replace('*', () => match);
      if (match && !Object.hasOwn(exports, subpath)) {
        entries.add(name + subpath.slice(1));
      }
    }
  }
  return [...entries];
}

/** Optional SDKs referenced by declarations, plus their declared type packages. */
export function publicTypePeers({ peerDependencies = {}, peerDependenciesMeta = {} }, declarations) {
  const modules = new Set();
  for (const [, specifier] of declarations.matchAll(/(?:from\s+|import\s*(?:\(\s*)?|<reference\s+types=)['"]([^'"]+)['"]/g)) {
    const parts = specifier.split('/');
    modules.add(specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]);
  }
  return Object.entries(peerDependencies).filter(([name]) =>
    peerDependenciesMeta[name]?.optional && (modules.has(name) || name.startsWith('@types/')));
}
