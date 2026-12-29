import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createTable } from 'delta-typescript';
import { bearerToken, createSQLiteCatalogServer } from 'iceberg-catalog';
import { RestCatalog } from 'iceberg-typescript/rest';
import { openMirrorPair, syncDeltaToIceberg, syncIcebergToDelta } from 'xtable-typescript';

const id = 9_007_199_254_740_993n;
const expected = [
  [],
  [{ id }],
  [{ id, region: null }],
  [{ id, region: null, active: null }],
  [
    { id, region: null, active: null },
    { id: id + 1n, region: 'West', active: true },
  ],
];

function deltaSchema(fields) {
  return {
    type: 'struct',
    fields: Object.entries(fields).map(([name, type]) => ({ name, type, nullable: true, metadata: {} })),
  };
}

async function verify(pair, pin, rows) {
  const { delta, iceberg } = pair;
  assert.deepEqual(pair.pin, pin);
  assert.equal(delta.metadata.id, pin.deltaTableId);
  assert.equal(delta.version, BigInt(pin.deltaVersion));
  assert.equal(iceberg.uuid(), pin.icebergTableId);
  assert.equal(iceberg.metadataLocation, pin.icebergMetadataLocation);
  assert.equal(iceberg.metadata['current-schema-id'], pin.icebergSchemaId);
  assert.equal(iceberg.currentSnapshot()?.['snapshot-id'].toString() ?? null, pin.icebergSnapshotId);
  for (const reader of [delta, iceberg]) {
    assert.deepEqual(
      reader.schema.fields.map((f) => f.name),
      Object.keys(rows[0] ?? { id }),
    );
    const actual = await Array.fromAsync(reader.scan());
    assert.deepEqual(
      actual.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
      rows,
    );
  }
}

async function exercise(catalog, warehouse, sourceFormat) {
  const forward = sourceFormat === 'DELTA';
  const table = { namespace: ['sales'], name: forward ? 'orders' : 'returns' };
  const iceberg = { catalog, table };
  const folder = join(warehouse, 'sales', table.name);
  let source = forward
    ? await createTable(folder, deltaSchema({ id: 'long' }))
    : await catalog.createTable(table, {
        type: 'struct',
        'schema-id': 0,
        fields: [{ id: 1, name: 'id', type: 'long', required: false }],
      });
  const delta = forward ? folder : fileURLToPath(source.location());
  const open = (options) => openMirrorPair({ delta, iceberg, ...options });
  const sync = () =>
    forward ? syncDeltaToIceberg(delta, { target: iceberg }) : syncIcebergToDelta(iceberg, { target: delta });
  const pins = [];
  async function publish() {
    const version = pins.length;
    if (version > 0) {
      await verify(await open(), pins[version - 1], expected[version - 1]);
      await assert.rejects(open({ deltaVersion: BigInt(version) }), { code: 'VERSION_UNAVAILABLE' });
    }
    const result = await sync();
    assert.equal(forward ? result.sourceVersion : result.version, BigInt(version));
    const pair = await open();
    const pin = JSON.parse(JSON.stringify(pair.pin));
    assert.equal(pin.sourceFormat, sourceFormat);
    assert.equal(pin.deltaVersion, String(version));
    assert.equal(pin.icebergMetadataLocation, (await catalog.loadTable(table)).metadataLocation);
    await verify(pair, pin, expected[version]);
    pins.push(pin);
    if (!forward) {
      const [commit] = await pair.delta.history({ limit: 1 });
      assert.equal(commit.operationParameters.sourceId, pin.icebergTableId);
      assert.equal(commit.operationParameters.schemaId, String(pin.icebergSchemaId));
      assert.equal(commit.operationParameters.metadataLocation, pin.icebergMetadataLocation);
      // Editing a property keeps the snapshot and layout, but publishes a different metadata file.
      source = await source.updateProperties({ 'report.note': 'Reviewed revision ' + version });
      assert.notEqual(source.metadataLocation, pin.icebergMetadataLocation);
      await verify(await open({ deltaVersion: BigInt(version) }), pin, expected[version]);
      await verify(await open(), pin, expected[version]);
    }
  }

  await publish();
  source = await source.append([{ id }]);
  await publish();
  for (const [name, type] of [
    ['region', 'string'],
    ['active', 'boolean'],
  ]) {
    source = forward
      ? await source.addColumns(deltaSchema({ [name]: type }).fields)
      : await source.updateSchema((schema) => schema.addColumn(name, type));
    await publish();
  }
  source = await source.append([expected[4][1]]);
  await publish();
  assert.equal((await sync()).status, 'up-to-date');
  assert.equal(pins[0].icebergSnapshotId, null);
  assert.ok(pins[1].icebergSnapshotId);
  assert.notEqual(pins[4].icebergSnapshotId, pins[1].icebergSnapshotId);
  const revisions = pins.slice(1, 4);
  assert.equal(new Set(revisions.map((p) => p.icebergSnapshotId)).size, 1);
  assert.equal(new Set(revisions.map((p) => p.icebergSchemaId)).size, 3);
  assert.equal(new Set(revisions.map((p) => p.icebergMetadataLocation)).size, 3);
  for (const [version, pin] of pins.entries()) {
    await verify(await open({ deltaVersion: BigInt(version) }), pin, expected[version]);
    await verify(await open({ pin }), pin, expected[version]);
  }
  await assert.rejects(open({ pin: pins[1], deltaVersion: 1n }), { code: 'INVALID_ARGUMENT' });
  await assert.rejects(open({ pin: { ...pins[1], icebergSchemaId: pins[2].icebergSchemaId } }), {
    code: 'TARGET_MISMATCH',
  });

  // Old metadata files remain in the log after the snapshot is retired.
  await catalog.expireSnapshots(table, { olderThan: Date.now() + 1, retainLast: 1 });
  const head = await catalog.loadTable(table);
  assert.equal(head.metadata.snapshots.length, 1);
  assert.ok(
    head.metadata['metadata-log'].some((m) => m['metadata-file'] === pins[1].icebergMetadataLocation),
  );
  for (const pin of revisions) {
    await assert.rejects(open({ pin }), { code: 'VERSION_UNAVAILABLE' });
    await assert.rejects(open({ deltaVersion: BigInt(pin.deltaVersion) }), {
      code: 'VERSION_UNAVAILABLE',
    });
  }
  await verify(await open({ pin: pins[4] }), pins[4], expected[4]);
  console.log(
    sourceFormat + ' source passed 5 publications, 3 schemas on one snapshot, JSON replay and expiry.',
  );

  if (!forward) {
    // Keep just the checkpoint for the current revision, as after log cleanup.
    const pair = await open({ deltaVersion: 4n });
    await pair.delta.checkpoint();
    await rename(
      join(delta, '_delta_log', '00000000000000000004.json'),
      join(delta, '_archived_commit.json'),
    );
    await verify(await open({ deltaVersion: 4n }), pins[4], expected[4]);
    await verify(await open({ pin: pins[4] }), pins[4], expected[4]);
    console.log('Property changes and checkpoint-only replay preserved the original metadata locations.');
    return;
  }
  await syncDeltaToIceberg(delta, { target: iceberg, rebuild: true });
  const rebuilt = await open({ deltaVersion: 4n });
  assert.equal(rebuilt.pin.icebergTableId, pins[4].icebergTableId);
  assert.notEqual(rebuilt.pin.icebergSnapshotId, pins[4].icebergSnapshotId);
  await verify(rebuilt, rebuilt.pin, expected[4]);
  await verify(await open({ pin: pins[4] }), pins[4], expected[4]);

  // Replace only the source log in this disposable warehouse. Both sources use version 4.
  await rename(join(delta, '_delta_log'), join(delta, '_previous_log'));
  let replacement = await createTable(
    delta,
    deltaSchema({ id: 'long', region: 'string', active: 'boolean' }),
  );
  const rows = [];
  for (let i = 1n; i <= 4n; i++) {
    const row = { id: i, region: 'East', active: true };
    replacement = await replacement.append([row]);
    rows.push(row);
  }
  assert.notEqual(replacement.metadata.id, pins[4].deltaTableId);
  await assert.rejects(open({ deltaVersion: 4n }), { code: 'TARGET_MISMATCH' });
  await syncDeltaToIceberg(delta, { target: iceberg, rebuild: true });
  const current = await open({ deltaVersion: 4n });
  assert.equal(current.pin.icebergTableId, pins[4].icebergTableId);
  assert.equal(current.pin.deltaTableId, replacement.metadata.id);
  await verify(current, current.pin, rows);
  for (const pin of [pins[4], rebuilt.pin]) {
    await assert.rejects(open({ pin }), { code: 'TARGET_MISMATCH' });
  }
  console.log(
    'Catalog rebuilds preserved the Iceberg identity and isolated the two Delta sources at version 4.',
  );
}

const root = await mkdtemp(join(tmpdir(), 'mirror-pairs-'));
const warehouse = join(root, 'warehouse');
const token = randomUUID();
let server;
try {
  server = await createSQLiteCatalogServer({
    database: join(root, 'catalog.sqlite'),
    warehouse,
    authenticate: bearerToken(token),
    logger: () => {},
  });
  const { port } = await server.listen(0, '127.0.0.1');
  const catalog = await RestCatalog.connect(`http://127.0.0.1:${port}`, { token, allowLocalFileIO: true });
  await catalog.createNamespace(['sales']);
  await exercise(catalog, warehouse, 'DELTA');
  await exercise(catalog, warehouse, 'ICEBERG');
} finally {
  try {
    await server?.close();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
