import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { publicTypeEntries } from '../public-types.mjs';

const options = { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, types: [] };
const printer = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });

function packageFiles(root, dir = '') {
  const files = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = dir + entry.name;
    if (entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.')) {
      files.push(...packageFiles(root, path + '/'));
    } else if (entry.isFile() && /\.(?:d\.[cm]?ts|[cm]?js)$/u.test(path)) {
      files.push('./' + path);
    }
  }
  return files;
}

function readApi(directory) {
  const root = resolve(directory);
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const entries = new Map();
  const issuer = join(root, '__consumer.mts');
  for (const name of publicTypeEntries(pkg, packageFiles(root))) {
    // Resolve package self-references under the import conditions used by ESM consumers.
    const specifier = pkg.exports ? name : './' + (pkg.types ?? pkg.typings ?? pkg.main ?? 'index.js');
    const result = ts.resolveModuleName(specifier, issuer, options, ts.sys, undefined, undefined, ts.ModuleKind.ESNext);
    const file = result.resolvedModule?.resolvedFileName;
    if (!file || !/\.d\.[cm]?ts$/u.test(file)) {
      throw new Error(`Build the declaration for ${name} in ${root} before comparing packages.`);
    }
    entries.set(name, file);
  }
  const program = ts.createProgram([...entries.values()], options);
  const checker = program.getTypeChecker();
  const api = new Map();
  for (const [name, file] of entries) {
    const source = program.getSourceFile(file);
    const module = source && checker.getSymbolAtLocation(source);
    if (!module) {
      throw new Error(`Expected a module in ${file}`);
    }
    api.set(name, '');
    for (const symbol of checker.getExportsOfModule(module)) {
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
      const nodes = target.getDeclarations();
      if (!nodes?.length) {
        throw new Error(`Resolve ${name} / ${symbol.name} and its type dependencies before comparing.`);
      }
      const signature = nodes.map(node => printer.printNode(ts.EmitHint.Unspecified, node, node.getSourceFile()));
      api.set(name + ' / ' + symbol.name, signature.join('\n'));
    }
  }
  return { pkg, api };
}

function compare(before, after) {
  if (before.pkg.name !== after.pkg.name) {
    throw new Error('Choose two builds of the same package.');
  }
  const report = [`## ${after.pkg.name} API changes (${before.pkg.version} to ${after.pkg.version})`];
  const changes = { Added: [], Changed: [], Removed: [] };
  for (const key of [...new Set([...before.api.keys(), ...after.api.keys()])].sort()) {
    if (!before.api.has(key)) {
      changes.Added.push(key);
    } else if (!after.api.has(key)) {
      changes.Removed.push(key);
    } else if (before.api.get(key) !== after.api.get(key)) {
      changes.Changed.push(key);
    }
  }
  for (const [title, items] of Object.entries(changes)) {
    if (items.length) {
      report.push('', '### ' + title, '', ...items.map(item => '- `' + item + '`'));
    }
  }
  if (report.length === 1) {
    report.push('', 'The compared declarations match.');
  }
  return report.join('\n');
}

const args = process.argv.slice(2);
if (args.length !== 2 || args.includes('--help')) {
  console.log('Usage: npm run --silent diff:api -- BEFORE_DIR AFTER_DIR');
  process.exitCode = args.includes('--help') ? 0 : 1;
} else {
  console.log(compare(readApi(args[0]), readApi(args[1])));
}
