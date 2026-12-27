import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

export const packages = [
  'iceberg-typescript', 'iceberg-sql', 'iceberg-catalog',
  'lakehouse-kafka', 'tableflow', 'lakehouse-mcp',
];

export const siblings = new Set([
  ...packages, 'avro-type', 'delta-typescript', 'kafka-platform',
]);

export function candidateDependencies(manifest) {
  const declared = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
    ...Object.keys(manifest.optionalDependencies ?? {}),
  ]);
  return packages.filter(name => declared.has(name));
}

export function readmeInstalls(readme) {
  const examples = [];
  for (const [index, line] of readme.split(/\r?\n/u).entries()) {
    for (const match of line.matchAll(
      /(?:^[\t ]*|`)(npm (?:install|i|add)(?:[\t ]+[^`\r\n]+)?)(?=`|$)/gu,
    )) {
      const command = match[1].trim();
      const specifiers = command.split(/\s+/u).slice(2).map((specifier) => {
        const parsed =
          /^((?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*)(?:@([a-zA-Z0-9.*+~^_-]+))?$/u.exec(specifier);
        if (!parsed) {
          throw new Error(`Unsupported install example on line ${index + 1}: ${command}`);
        }
        return { name: parsed[1], version: parsed[2], specifier };
      });
      examples.push({ line: index + 1, command, specifiers });
    }
  }
  return examples;
}

export function latestInstall(example, manifest, versions, archives = {}) {
  const sibling = (name) => archives[name] ?? `${name}@${versions[name]}`;
  const names = new Set();
  const result = example.specifiers.map(({ name, specifier }) => {
    names.add(name);
    return siblings.has(name) ? sibling(name) : specifier;
  });
  const required = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}).filter(
      (name) => !manifest.peerDependenciesMeta?.[name]?.optional,
    ),
    manifest.name,
  ]);
  for (const name of required) {
    if (siblings.has(name) && !names.has(name)) {
      result.push(sibling(name));
      names.add(name);
    }
  }
  return result;
}

export function documentedInstall(example, versions, archives = {}) {
  return example.specifiers.map(({ name, version, specifier }) =>
    siblings.has(name) && (!version || version === 'latest')
      ? archives[name] ?? `${name}@${versions[name]}`
      : specifier,
  );
}

function installedManifest(consumer, from, name) {
  for (let directory = from; ; directory = dirname(directory)) {
    const path = join(directory, 'node_modules', name, 'package.json');
    if (existsSync(path)) {
      return { path, manifest: JSON.parse(readFileSync(path, 'utf8')) };
    }
    if (directory === consumer || directory === dirname(directory)) {
      return;
    }
  }
}

export function verifyLatestSiblings(consumer, roots, versions, integrities) {
  const lock = integrities && JSON.parse(
    readFileSync(join(consumer, 'package-lock.json'), 'utf8'),
  ).packages;
  const visited = new Set();
  function visit(from, name, optional = false) {
    const installed = installedManifest(consumer, from, name);
    if (!installed) {
      if (optional) return;
      throw new Error(`Missing ${name} from ${from}`);
    }
    const { path, manifest } = installed;
    if (manifest.version !== versions[name]) {
      throw new Error(
        `${from} resolves ${name}@${manifest.version}; latest is ${versions[name]}`,
      );
    }
    if (integrities?.[name]) {
      const location = relative(consumer, dirname(path)).split(sep).join('/');
      if (lock[location]?.integrity !== integrities[name]) {
        throw new Error(`${location} does not resolve to the supplied ${name} archive`);
      }
    }
    if (visited.has(path)) return;
    visited.add(path);
    const dependencies = {
      ...manifest.peerDependencies, ...manifest.dependencies,
      ...manifest.optionalDependencies,
    };
    for (const dependency of Object.keys(dependencies)) {
      if (!siblings.has(dependency)) continue;
      const isOptional = Boolean(
        manifest.optionalDependencies?.[dependency] ||
        (!manifest.dependencies?.[dependency] &&
          manifest.peerDependenciesMeta?.[dependency]?.optional),
      );
      visit(dirname(path), dependency, isOptional);
    }
  }
  for (const name of roots) visit(consumer, name);
}
