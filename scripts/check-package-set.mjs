import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { arrowConsumerCases, publicTypeEntries, publicTypePeers } from './public-types.mjs';

const { values, positionals } = parseArgs({
  options: {
    individual: { type: 'boolean' },
    metadata: { type: 'boolean' },
    types: { type: 'boolean' },
    'all-types': { type: 'boolean' },
    'strict-api': { type: 'boolean' },
    'timeout-ms': { type: 'string', default: '600000' },
    entry: { type: 'string', multiple: true, default: [] },
  },
  allowPositionals: true,
});
if (!positionals.length) throw new Error('Pass one or more npm package tarballs');
const timeout = Number(values['timeout-ms']);
if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 2_147_483_647) {
  throw new RangeError('Use an integer from 1 to 2147483647 for --timeout-ms');
}
const archives = new Map();
const manifests = new Map();
const typeEntries = new Map();
const typePeers = new Map();
for (const file of positionals) {
  const path = resolve(file);
  const manifest = JSON.parse(execFileSync('tar', ['-xOzf', path, 'package/package.json']));
  const { name } = manifest;
  if (!name || archives.has(name)) throw new Error(`Missing or duplicate package name in ${file}`);
  archives.set(name, 'file:' + path);
  manifests.set(name, manifest);
  if (values['all-types']) {
    const files = execFileSync('tar', ['-tzf', path], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
      .split('\n').map(file => file.replace(/^package\//, './'));
    typeEntries.set(name, publicTypeEntries(manifest, files));
    const declarations = files.filter(file => /\.d\.[cm]?ts$/.test(file));
    if (manifest.peerDependenciesMeta && declarations.length) {
      const paths = declarations.map(file => 'package/' + file.slice(2));
      const source = execFileSync('tar', ['-xOzf', path, '--', ...paths], {
        encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
      });
      typePeers.set(name, publicTypePeers(manifest, source));
    }
  }
}

const strictApi = values['strict-api'];
const types = strictApi || values.types || values['all-types'];
const entries = [...new Set(values.entry)];
for (const entry of entries) {
  if (![...archives.keys()].some(name => entry.startsWith(name + '/')) ||
      entry.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error('Expected a named subpath of a supplied package: ' + entry);
  }
}

function check(dependencies) {
  const directory = mkdtempSync(join(tmpdir(), 'lakehouse-consumer-'));
  const cwd = join(directory, 'consumer');
  const roots = Object.keys(dependencies);
  const typedFixtures = [];
  const engines = [
    ['duckdb-typescript', 'DuckDB'], ['doris-typescript', 'Doris'], ['greptime-db', 'Greptime'],
    ['iceberg-sql', 'SqlSession'], ['spark-sql', 'SqlSession'],
  ].filter(([name]) => roots.includes(name));
  const frames = ['pandas-typescript', 'daft-typescript'].filter(name => roots.includes(name));
  const requested = entries.filter(entry => roots.some(name => entry.startsWith(name + '/')));
  const catalogs = strictApi
    ? roots.filter(name => manifests.get(name).exports?.['./errors']).map(name => name + '/errors')
    : [];
  const names = [...new Set([...roots, ...requested, ...catalogs])];
  const synchronous = strictApi ? roots.flatMap(name =>
    Object.entries(manifests.get(name).exports ?? {})
      .filter(([key, target]) => key.startsWith('.') && !key.includes('*') &&
        typeof target?.['module-sync'] === 'string')
      .map(([key]) => name + key.slice(1))) : [];
  const metadata = roots.filter(name => values.metadata ||
    (strictApi && manifests.get(name).exports?.['./package.json']));
  const run = (command, args, stdout = 'ignore') => execFileSync(command, args, {
    cwd, stdio: ['ignore', stdout, 'inherit'], timeout,
  });
  const npm = (...args) => process.env.npm_execpath
    ? run(process.execPath, [process.env.npm_execpath, ...args])
    : run('npm', args);
  try {
    const devDependencies = types ? { typescript: 'latest', '@types/node': 'latest' } : {};
    mkdirSync(cwd);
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
    copyFileSync(new URL('./check-imports.mjs', import.meta.url), join(cwd, 'check-imports.mjs'));
    writeFileSync(join(cwd, 'imports.json'), JSON.stringify({
      names, synchronous,
      metadata: metadata.map(name => [name, manifests.get(name).version]),
    }));
    if (catalogs.length) {
      copyFileSync(new URL('./check-error-guards.mjs', import.meta.url), join(cwd, 'check-error-guards.mjs'));
    }
    if (synchronous.length) {
      copyFileSync(new URL('./check-module-sync.mjs', import.meta.url), join(cwd, 'check-module-sync.mjs'));
      // Separate processes give each loader the first chance to initialize the package.
      for (const first of ['require', 'import']) {
        run(process.execPath, ['check-module-sync.mjs', first], 'inherit');
      }
    }
    run(process.execPath, ['check-imports.mjs', ...catalogs], 'inherit');
    if (strictApi) {
      function fixture(file, required, optional = []) {
        if (!required.every(name => roots.includes(name))) return;
        copyFileSync(new URL(file, import.meta.url), join(cwd, file));
        const flags = [];
        if (file.endsWith('.mts')) {
          typedFixtures.push(file);
          flags.push('--experimental-strip-types');
        }
        run(process.execPath, [...flags, file, ...optional.filter(name => roots.includes(name))], 'inherit');
      }
      fixture('check-model-clients.mjs', [
        'ollama-typescript', 'litellm-typescript', 'langchain-typescript', 'vllm-typescript',
      ]);
      fixture('check-svg-canvas.mjs', ['svg-typescript', 'skia-typescript', 'canvas-typescript']);
      fixture('check-media-pipeline.mjs', [
        'blender-typescript', 'skia-typescript', 'opencv-typescript', 'imagemagick-typescript', 'ffmpeg-typescript',
      ], ['cad-typescript']);
      fixture('check-arrow-runs.mjs', ['arrow-typescript'], [
        'ducklake-typescript', 'spark-sql', 'iceberg-sql', 'trino-typescript', 'onnx-typescript', 'sklearn-typescript',
      ]);
      fixture('check-integer-codecs.mjs', ['arrow-typescript', 'avro-type', 'buffers-protocol']);
      fixture('check-column-lineage.mts', ['sqlglot-typescript', 'openlineage', 'marquez-typescript']);
      fixture('check-data-quality.mjs', [
        'luovell-typescript', 'ray-typescript', 'optima-typescript', 'deequ-typescript',
      ]);
      fixture('check-mysql-redis.mjs', [
        'mysql-database-typescript', 'mysql-protocol', 'redis-platform',
      ]);
      fixture('check-columnar-training.mts', [
        'arrow-typescript', 'datafusion-typescript', 'xgboost-typescript', 'datasketches',
      ]);
      fixture('check-numeric-pipeline.mts', [
        'sympy-typescript', 'numpy-typescript', 'scipy-typescript',
        'pytorch-typescript', 'pandas-typescript', 'sklearn-typescript',
      ]);
      fixture('check-opendal.mjs', ['opendal-typescript', 'parquet-typescript'],
        ['arrow-typescript', 'avro-type', 'beam-typescript', 'daft-typescript', 'deequ-typescript']);
      if (engines.length && frames.length) {
        fixture('check-query-frames.mjs', [], [...engines.map(([name]) => name), ...frames, 'sqlglot-typescript']);
      }
      fixture('check-processing.mjs', [
        'lakeflow', 'beam-typescript', 'daft-typescript', 'camel-typescript', 'chronon-typescript',
      ]);
      fixture('check-shared-changes.mjs', [
        'delta-typescript', 'opensharing-typescript', 'lakeflow', 'iceberg-typescript',
      ]);
      fixture('check-lakehouse-engines.mts', [
        'enzyme-typescript', 'lakebranch', 'lakepilot', 'zerobus-typescript',
        'lakeflow', 'reyden-typescript', 'optima-typescript',
        'iceberg-typescript', 'iceberg-catalog', 'delta-typescript',
      ]);
      fixture('check-governed-metrics.mjs', [
        'unity-catalog', 'delta-typescript', 'daft-typescript', 'duckdb-typescript', 'ossie-typescript', 'pandas-typescript',
      ]);
      fixture('check-range-readers.mjs', ['arrow-typescript', 'avro-type', 'parquet-typescript']);
      fixture('check-delta-limits.mjs', ['delta-typescript', 'parquet-typescript']);
      fixture('check-sql-results.mts', ['iceberg-sql', 'spark-sql']);
      fixture('check-query-types.mts', [
        'iceberg-sql', 'spark-sql', 'daft-typescript', 'pandas-typescript',
      ]);
      fixture('check-storage-roundtrip.mjs', ['arrow-typescript', 'avro-type', 'parquet-typescript',
        'iceberg-typescript', 'hadoop-typescript', 's3-typescript', 'iceberg-sql', 'spark-sql']);
      for (const name of ['iceberg-sql', 'spark-sql']) {
        if (!roots.includes(name)) continue;
        copyFileSync(new URL('./check-sql-limits.mjs', import.meta.url), join(cwd, 'sql.mjs'));
        run(process.execPath, ['sql.mjs', name], 'inherit');
      }
    }
    if (values['all-types']) {
      // Resolve optional SDKs from a parent project so their own peers stay
      // separate from the runtime install shared by all supplied packages.
      const peers = {};
      for (const [name, range] of roots.flatMap(root => typePeers.get(root) ?? [])) {
        if (!existsSync(join(cwd, 'node_modules', name, 'package.json'))) {
          peers[name] ??= range;
        }
      }
      if (Object.keys(peers).length) {
        writeFileSync(join(directory, 'package.json'), JSON.stringify({ private: true, dependencies: peers }));
        npm('--prefix', directory, 'install', '--ignore-scripts', '--strict-peer-deps', '--legacy-peer-deps=false',
          '--force=false', '--no-audit', '--no-fund');
        npm('--prefix', directory, 'ls', '--all');
      }
    }
    if (types) {
      const cases = strictApi ? arrowConsumerCases(roots) : [];
      if (strictApi && roots.includes('opendal-typescript')) {
        cases.push(
          'declare const storage: import("opendal-typescript").Operator;',
          'const file = await storage.openRangeSource("orders.parquet");',
          '// @ts-expect-error Readers use safe integer byte offsets.',
          'await file.readRange(0n, 1);',
        );
        if (roots.includes('daft-typescript')) cases.push('await (await import("daft-typescript")).readParquet(file).collect();');
        if (roots.includes('deequ-typescript')) cases.push('await (await import("deequ-typescript")).fromParquet(file);');
        if (roots.includes('beam-typescript') && roots.includes('parquet-typescript')) {
          cases.push('(await import("beam-typescript/parquet")).readParquet(file);');
        }
      }
      if (strictApi && roots.includes('opensharing-typescript') && roots.includes('lakeflow')) {
        cases.push(
          'declare const client: import("opensharing-typescript/client").SharingClient;',
          'const { sharedDeltaChanges } = await import("lakeflow/sharing");',
          'const table = { share: "shop", schema: "sales", name: "orders" };',
          'const feed = sharedDeltaChanges(client, table, { keys: ["id"], start: 0n, maxCommits: 1, maxFiles: 1 });',
          'const version: bigint = (await feed.read(undefined)).cursor.version;',
          '// @ts-expect-error Starting versions use the same bigint type as local Delta cursors.',
          'sharedDeltaChanges(client, table, { keys: ["id"], start: 1 });',
        );
      }
      if (strictApi && ['lakeflow', 'beam-typescript', 'chronon-typescript', 'daft-typescript'].every(name => roots.includes(name))) {
        cases.push(
          'const lakeflow = await import("lakeflow");',
          'const job = new lakeflow.Pipeline("shop");',
          'const orders = job.connect("orders", lakeflow.fromRows([{ id: 1n }]));',
          'const beam = new (await import("beam-typescript")).Pipeline();',
          'const records: AsyncIterable<{ id: bigint }> = beam.from(() => job.rows(orders));',
          'const frame = (await import("daft-typescript")).fromSource(() => records);',
          'declare const store: import("chronon-typescript").FeatureStore;',
          'await (await import("chronon-typescript/integrations")).ingestRows(store, "orders", frame);',
        );
      }
      if (strictApi && frames.length) {
        for (const [name, engine] of engines) {
          const db = name.replaceAll('-', '_');
          cases.push(`declare const ${db}: import("${name}").${engine};`);
          for (const frame of frames) {
            cases.push(`(await import("${frame}")).fromQueryResult(await ${db}.query("SELECT 1 AS id"));`);
          }
          if (engine === 'SqlSession' && frames.includes('daft-typescript')) cases.push(
            `(await import("daft-typescript")).fromQueryStream(options => ${db}.stream("SELECT 1 AS id", options));`,
          );
        }
      }
      if (strictApi && ['arrow-typescript', 'avro-type', 'parquet-typescript'].every(name => roots.includes(name))) {
        cases.push(
          'type Source = import("arrow-typescript").RangeSource & import("avro-type").RangeSource & import("parquet-typescript").RangeSource;',
          'const accepts = (_source: Source) => {};',
        );
        if (roots.includes('opendal-typescript')) cases.push('accepts(file);');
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
      const imports = names.map((name, i) => name.endsWith('.json')
        ? `import pkg${i} from ${JSON.stringify(name)} with { type: "json" }; void pkg${i};`
        : `import * as pkg${i} from ${JSON.stringify(name)}; void pkg${i};`);
      const additional = roots.flatMap(name => typeEntries.get(name) ?? []).filter(entry => !names.includes(entry));
      const declarations = additional.map((entry, i) => `import type * as api${i} from ${JSON.stringify(entry)};`);
      writeFileSync(join(cwd, 'consumer.mts'), [...imports, ...declarations, ...cases].join('\n'));
      run(process.execPath, [
        join(cwd, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict',
        ...(strictApi || values['all-types'] ? ['--exactOptionalPropertyTypes', '--noUncheckedIndexedAccess', '--skipLibCheck', 'false'] : []),
        ...(values['all-types'] ? ['--verbatimModuleSyntax'] : []),
        '--module', 'nodenext', '--resolveJsonModule', '--target', 'es2023', '--types', 'node', 'consumer.mts', ...typedFixtures,
      ], 'inherit');
      if (values['all-types']) {
        console.log('PASS', additional.length, 'additional public type imports');
      }
    }
    if (['spark-typescript', 'spark-sql', 'delta-typescript', 'xtable-typescript',
      'iceberg-typescript'].every(name => Object.hasOwn(dependencies, name))) {
      copyFileSync(new URL('./check-table-roundtrip.mjs', import.meta.url), join(cwd, 'tables.mjs'));
      run(process.execPath, ['tables.mjs']);
      console.log('PASS Delta, Spark and Iceberg row checks');
    }
    console.log('PASS', names.join(', '));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

if (values.individual) {
  for (const [name, archive] of archives) check({ [name]: archive });
}
if (!values.individual || archives.size > 1) check(Object.fromEntries(archives));
