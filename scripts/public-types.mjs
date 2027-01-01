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
export function publicTypePeers({ name, peerDependencies = {}, peerDependenciesMeta = {} }, declarations) {
  const modules = new Set();
  for (const [, specifier] of declarations.matchAll(/(?:from\s+|import\s*(?:\(\s*)?|<reference\s+types=)['"]([^'"]+)['"]/g)) {
    const parts = specifier.split('/');
    modules.add(specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]);
  }
  // Spark forwards its server adapters through spark-sql. Their SDK imports
  // only appear in the second package's declarations.
  const peers = [];
  if (name === 'spark-typescript' && modules.has('spark-sql')) {
    if (/from\s+['"]spark-sql\/connect['"]/.test(declarations)) { modules.add('ts-spark-connector'); }
    if (/from\s+['"]spark-sql\/thrift['"]/.test(declarations)) { peers.push(['hive-driver', '>=1.0.1']); }
  }
  return peers.concat(Object.entries(peerDependencies).filter(([name]) =>
    peerDependenciesMeta[name]?.optional && (modules.has(name) || name.startsWith('@types/'))));
}

/** Type-check calls with the producer's actual return type, including partial package sets. */
export function arrowConsumerCases(roots) {
  if (!roots.includes('arrow-typescript')) { return []; }
  const calls = {
    'ducklake-typescript': [
      'declare const lake: import("ducklake-typescript").DuckLake;',
      'await lake.createTableFromArrow("ledger", ipcTable);',
      'await lake.appendArrow("ledger", ipcTable);',
    ],
    'trino-typescript': [
      'declare const memory: import("trino-typescript").MemoryConnector;',
      'memory.registerArrow("default", "ledger", ipcTable);',
    ],
    'spark-sql': ['(await import("spark-sql")).arrowSource(ipcTable);'],
    'onnx-typescript': [
      'const { createTableFeeds } = await import("onnx-typescript");',
      'declare const model: Parameters<typeof createTableFeeds>[0];',
      'createTableFeeds(model)(ipcTable);',
    ],
    'sklearn-typescript': [
      'const { NamedTransformer, StandardScaler } = await import("sklearn-typescript");',
      'new NamedTransformer(new StandardScaler(), ["cost"]).fitTransform(ipcTable);',
    ],
  };
  const cases = roots.flatMap(name => Object.hasOwn(calls, name) ? calls[name] : []);
  if (roots.includes('spark-sql') && roots.includes('iceberg-sql')) {
    cases.push(
      'const provider = (await import("spark-sql")).arrowSource(ipcTable);',
      'new (await import("iceberg-sql")).SqlSession().register("ledger", provider);',
    );
  }
  if (cases.length) {
    cases.unshift('const ipcTable = (await import("arrow-typescript")).tableFromIPC(new Uint8Array());');
  }
  return cases;
}
