import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  options: {
    individual: { type: 'boolean' },
    types: { type: 'boolean' },
    'strict-api': { type: 'boolean' },
    entry: { type: 'string', multiple: true, default: [] },
  },
  allowPositionals: true,
});
if (!positionals.length) throw new Error('Pass one or more npm package tarballs');
const archives = new Map();
for (const file of positionals) {
  const path = resolve(file);
  const { name } = JSON.parse(execFileSync('tar', ['-xOzf', path, 'package/package.json']));
  if (!name || archives.has(name)) throw new Error(`Missing or duplicate package name in ${file}`);
  archives.set(name, 'file:' + path);
}

const strictApi = values['strict-api'];
const types = strictApi || values.types;
const entries = [...new Set(values.entry)];
for (const entry of entries) {
  if (![...archives.keys()].some(name => entry.startsWith(name + '/')) ||
      entry.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error('Expected a named subpath of a supplied package: ' + entry);
  }
}

function check(dependencies) {
  const cwd = mkdtempSync(join(tmpdir(), 'lakehouse-consumer-'));
  const roots = Object.keys(dependencies);
  const names = [...roots, ...entries.filter(entry => roots.some(name => entry.startsWith(name + '/')))];
  const run = (command, args, stdout = 'ignore') => execFileSync(command, args, {
    cwd, stdio: ['ignore', stdout, 'inherit'], timeout: 600_000,
  });
  const npm = (...args) => process.env.npm_execpath
    ? run(process.execPath, [process.env.npm_execpath, ...args])
    : run('npm', args);
  try {
    const devDependencies = types ? { typescript: 'latest', '@types/node': 'latest' } : {};
    const pairedPubSub = strictApi && roots.includes('airbyte-typescript') && roots.includes('debezium');
    // Exercise declaration resolution with the optional SDK actually installed.
    if (pairedPubSub) devDependencies['@google-cloud/pubsub'] = '^6.5.0';
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({
      private: true, type: 'module', dependencies, devDependencies,
    }));
    npm('install', '--strict-peer-deps', '--legacy-peer-deps=false', '--force=false',
      '--include=dev', '--package-lock=true', '--no-audit', '--no-fund');
    npm('ls', '--all');
    const { packages } = JSON.parse(readFileSync(join(cwd, 'package-lock.json'), 'utf8'));
    for (const path of Object.keys(packages)) {
      const name = path.split('node_modules/').at(-1);
      if (Object.hasOwn(dependencies, name) && path !== 'node_modules/' + name) {
        throw new Error(`Found a second copy of ${name} at ${path}`);
      }
    }
    for (const name of names) {
      run(process.execPath, ['--input-type=module', '-e',
        'await import(process.argv[1]); process.exit(0)', name]);
    }
    if (strictApi) {
      const catalogs = names.filter(name => name.endsWith('/errors'));
      if (catalogs.length) {
        copyFileSync(new URL('./check-error-guards.mjs', import.meta.url), join(cwd, 'guards.mjs'));
        run(process.execPath, ['guards.mjs', ...catalogs], 'inherit');
      }
      if (['arrow-typescript', 'avro-type', 'parquet-typescript'].every(name => roots.includes(name))) {
        copyFileSync(new URL('./check-range-readers.mjs', import.meta.url), join(cwd, 'ranges.mjs'));
        run(process.execPath, ['ranges.mjs'], 'inherit');
      }
      const roundtrip = ['arrow-typescript', 'avro-type', 'parquet-typescript',
        'iceberg-typescript', 'hadoop-typescript', 's3-typescript', 'iceberg-sql', 'spark-sql'];
      if (roundtrip.every(name => roots.includes(name))) {
        copyFileSync(new URL('./check-storage-roundtrip.mjs', import.meta.url), join(cwd, 'storage.mjs'));
        run(process.execPath, ['storage.mjs'], 'inherit');
      }
      for (const name of ['iceberg-sql', 'spark-sql']) {
        if (!roots.includes(name)) continue;
        copyFileSync(new URL('./check-sql-limits.mjs', import.meta.url), join(cwd, 'sql.mjs'));
        run(process.execPath, ['sql.mjs', name], 'inherit');
      }
    }
    if (types) {
      const cases = [];
      if (strictApi && ['arrow-typescript', 'avro-type', 'parquet-typescript'].every(name => roots.includes(name))) {
        cases.push(
          'type Source = import("arrow-typescript").RangeSource & import("avro-type").RangeSource & import("parquet-typescript").RangeSource;',
          'const accepts = (_source: Source) => {};',
        );
        if (roots.includes('iceberg-typescript')) cases.push(
          'const { localFileIO, openRangeSource } = await import("iceberg-typescript/storage");',
          'accepts(await openRangeSource(localFileIO, "file"));',
        );
        if (roots.includes('s3-typescript')) cases.push(
          'declare const object: import("s3-typescript/storage").RangeSource;',
          'accepts(object); await object.close();',
        );
        if (roots.includes('hadoop-typescript')) cases.push(
          'declare const stream: import("hadoop-typescript/common/fs").FSDataInputStream;',
          'accepts(stream.asRangeSource());',
        );
      }
      if (pairedPubSub) {
        cases.push(
          'declare const publisher: import("debezium").PubSubServerClient;',
          'declare const settings: import("debezium").PubSubServerPublishOptions;',
          'publisher.topic("events", settings);',
          '// @ts-expect-error The sink sends numeric batching thresholds.',
          'publisher.topic("events", { ...settings, batching: { ...settings.batching, maxBytes: "4" } });',
        );
      }
      if (strictApi && names.includes('debezium/server')) {
        cases.push(
          'declare const producer: import("debezium/server").EventHubsServerProducer;',
          '// @ts-expect-error A batch must expose the Event Hubs batch operations.',
          'await producer.sendBatch(123);',
          '// @ts-expect-error Batch creation preserves its return type.',
          '(await producer.createBatch()).nonexistent();',
        );
      }
      if (strictApi && roots.includes('flink-typescript')) {
        cases.push(
          '// @ts-expect-error A void producer must declare whole-request acknowledgement.',
          'const invalid: import("flink-typescript").KafkaProducerClient = { connect() {}, disconnect() {}, send() {} };',
        );
      }
      writeFileSync(join(cwd, 'consumer.mts'), names.map((name, i) =>
        `import * as pkg${i} from ${JSON.stringify(name)}; void pkg${i};`).concat(cases).join('\n'));
      run(process.execPath, [
        join(cwd, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict',
        ...(strictApi ? ['--exactOptionalPropertyTypes', '--noUncheckedIndexedAccess', '--skipLibCheck', 'false'] : []),
        '--module', 'nodenext', '--target', 'es2023', '--types', 'node', 'consumer.mts',
      ], 'inherit');
    }
    if (['spark-typescript', 'spark-sql', 'delta-typescript', 'xtable-typescript',
      'iceberg-typescript'].every(name => Object.hasOwn(dependencies, name))) {
      copyFileSync(new URL('./check-table-roundtrip.mjs', import.meta.url), join(cwd, 'tables.mjs'));
      run(process.execPath, ['tables.mjs']);
      console.log('PASS Delta, Spark and Iceberg row checks');
    }
    console.log('PASS', names.join(', '));
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

if (values.individual) {
  for (const [name, archive] of archives) check({ [name]: archive });
}
if (!values.individual || archives.size > 1) check(Object.fromEntries(archives));
