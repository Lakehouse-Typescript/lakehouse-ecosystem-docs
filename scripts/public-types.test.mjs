import assert from 'node:assert/strict';
import test from 'node:test';
import { publicTypeEntries, publicTypePeers } from './public-types.mjs';

test('collect ESM types, sibling declarations and public wildcard modules', () => {
  const entries = publicTypeEntries({
    name: '@example/client',
    exports: {
      '.': { types: './dist/index.d.ts', default: './dist/index.js' },
      './node': './dist/node.js',
      './browser': { import: { types: './browser.d.mts' }, require: './browser.cjs' },
      './protocol/*': { types: './dist/protocol/*.d.ts', default: './dist/protocol/*.js' },
      './protocol/private': null,
      './schemas/*': './schemas/*',
      './package.json': './package.json',
    },
  }, ['./dist/protocol/send.d.ts', './dist/protocol/send.js', './dist/protocol/private.d.ts']);
  assert.deepEqual(entries, [
    '@example/client', '@example/client/node', '@example/client/browser', '@example/client/protocol/send',
  ]);
});

test('the package root also works with a single main entry', () => {
  assert.deepEqual(publicTypeEntries({ name: 'client', exports: './dist/index.js' }, []), ['client']);
});

test('install declared optional peers used by adapter declarations', () => {
  const manifest = {
    peerDependencies: { '@cloud/sdk': '>=1', db: '>=2', '@types/db': '>=3', unused: '>=4', required: '>=5' },
    peerDependenciesMeta: {
      '@cloud/sdk': { optional: true }, db: { optional: true },
      '@types/db': { optional: true }, unused: { optional: true },
    },
  };
  const declarations = `
    import type { Client } from '@cloud/sdk/node';
    export type Options = import("db/options").Options;
    export { run } from 'required';
    import './unused.js';
  `;
  assert.deepEqual(publicTypePeers(manifest, declarations), [
    ['@cloud/sdk', '>=1'], ['db', '>=2'], ['@types/db', '>=3'],
  ]);
});
