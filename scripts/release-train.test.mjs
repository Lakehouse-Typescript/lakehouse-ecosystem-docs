import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  candidateDependencies, documentedInstall, latestInstall, readmeInstalls, verifyLatestSiblings,
} from './release-train.mjs';

test('selects each declared candidate once in build order', () => {
  assert.deepEqual(candidateDependencies({
    dependencies: { 'iceberg-sql': '>=0.7.0', 'avro-type': '>=0.1.0' },
    devDependencies: { 'iceberg-typescript': '>=0.8.0' },
    peerDependencies: { 'iceberg-typescript': '>=0.8.0', 'lakehouse-kafka': '*' },
    optionalDependencies: { 'iceberg-catalog': '*' },
  }), ['iceberg-typescript', 'iceberg-sql', 'iceberg-catalog', 'lakehouse-kafka']);
  assert.deepEqual(candidateDependencies({ name: 'tableflow' }), []);
});

test('finds README commands in code blocks and tables', () => {
  const examples = readmeInstalls([
    '```sh',
    'npm install iceberg-sql',
    '```',
    '| npm | `npm i iceberg-typescript @scope/example` |',
  ].join('\n'));
  assert.deepEqual(examples.map(({ line }) => line), [2, 4]);
  assert.deepEqual(examples[1].specifiers.map(({ name }) => name), [
    'iceberg-typescript', '@scope/example',
  ]);
  assert.throws(() => readmeInstalls('npm install --global tableflow'), /line 1/);
});

test('keeps documented pins and checks latest required siblings', () => {
  const [example] = readmeInstalls('npm install iceberg-sql@0.7.0 @scope/example');
  const versions = { 'iceberg-sql': '0.8.0', 'iceberg-typescript': '0.9.0' };
  assert.deepEqual(documentedInstall(example, versions), [
    'iceberg-sql@0.7.0', '@scope/example',
  ]);
  assert.deepEqual(latestInstall(example, {
    name: 'iceberg-sql',
    peerDependencies: { 'iceberg-typescript': '>=0.7.0' },
  }, versions), [
    'iceberg-sql@0.8.0', '@scope/example', 'iceberg-typescript@0.9.0',
  ]);
});

test('uses candidate archives for latest siblings and preserves documented pins', () => {
  const [example] = readmeInstalls('npm install iceberg-sql@0.7.0 iceberg-typescript');
  const versions = { 'iceberg-sql': '0.8.0', 'iceberg-typescript': '0.9.0' };
  const archives = { 'iceberg-sql': '/tmp/sql.tgz', 'iceberg-typescript': '/tmp/iceberg.tgz' };
  assert.deepEqual(documentedInstall(example, versions, archives), [
    'iceberg-sql@0.7.0', '/tmp/iceberg.tgz',
  ]);
  assert.deepEqual(latestInstall(example, { name: 'iceberg-sql' }, versions, archives), [
    '/tmp/sql.tgz', '/tmp/iceberg.tgz',
  ]);
});

test('checks archive integrity even when a registry package has the same version', (t) => {
  const consumer = mkdtempSync(join(tmpdir(), 'release-integrity-test-'));
  t.after(() => rmSync(consumer, { recursive: true, force: true }));
  const name = 'iceberg-typescript';
  const directory = join(consumer, 'node_modules', name);
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'package.json'), JSON.stringify({ name, version: '0.9.0' }));
  const lock = (integrity) => writeFileSync(join(consumer, 'package-lock.json'), JSON.stringify({
    packages: { [`node_modules/${name}`]: { integrity } },
  }));
  const versions = { [name]: '0.9.0' };
  const integrities = { [name]: 'sha512-candidate' };
  lock('sha512-published');
  assert.throws(() => verifyLatestSiblings(consumer, [name], versions, integrities), /supplied/);
  lock(integrities[name]);
  verifyLatestSiblings(consumer, [name], versions, integrities);
});

test('detects older nested siblings even when the top-level version is latest', (t) => {
  const consumer = mkdtempSync(join(tmpdir(), 'release-train-test-'));
  t.after(() => rmSync(consumer, { recursive: true, force: true }));
  function packageAt(directory, manifest) {
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'package.json'), JSON.stringify(manifest));
  }
  const tableflow = join(consumer, 'node_modules', 'tableflow');
  const iceberg = join(consumer, 'node_modules', 'iceberg-typescript');
  packageAt(tableflow, {
    name: 'tableflow', version: '1.0.0',
    dependencies: { 'iceberg-typescript': '>=0.7.0' },
  });
  packageAt(iceberg, { name: 'iceberg-typescript', version: '0.9.0' });
  const versions = { tableflow: '1.0.0', 'iceberg-typescript': '0.9.0' };
  verifyLatestSiblings(consumer, ['tableflow'], versions);
  packageAt(join(tableflow, 'node_modules', 'iceberg-typescript'), {
    name: 'iceberg-typescript', version: '0.7.0',
  });
  assert.throws(
    () => verifyLatestSiblings(consumer, ['tableflow'], versions),
    /resolves iceberg-typescript@0.7.0; latest is 0.9.0/,
  );
});
