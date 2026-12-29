// Run with node shared-replay.mjs. Each update starts in a fresh process.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { createTable, s } from 'delta-typescript';
import { UnityCatalog } from 'iceberg-typescript/unity-catalog';
import { bearerTokens, createUnityCatalog } from 'unity-catalog';
import { openMirrorPair, syncDeltaToIceberg } from 'xtable-typescript';
import { Pipeline } from 'lakeflow-typescript';
import { icebergChanges } from 'lakeflow-typescript/iceberg';
import { sharedDeltaChanges } from 'lakeflow-typescript/sharing';
import { connectIceberg, createProfile, SharingClient, SharingProvider } from 'opensharing-typescript';

const orders = { share: 'store', schema: 'sales', name: 'orders' };
const mirror = { namespace: ['sales'], name: 'orders_iceberg' };
const original = { id: 1n, units: 5 };
const added = { id: 9007199254740993n, qty: 12 };
const last = { id: 9007199254740995n, qty: 21 };

// Delta emits each commit's field names. Project both names to the current report column.
function report(rows) {
  return rows
    .map(({ id, qty, units }) => ({ id: String(id), qty: qty ?? units }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

async function consume(root, stage) {
  const profile = await readFile(join(root, 'reader.share'), 'utf8');
  const catalog = await connectIceberg(profile, 'store');
  const job = new Pipeline('sales', { checkpoint: join(root, 'sales.sqlite') });
  const delta = job.connect(
    'orders',
    sharedDeltaChanges(new SharingClient(profile), orders, {
      keys: ['id'],
      maxFiles: 1,
    }),
  );
  const ice = job.connect(
    'orders_iceberg',
    icebergChanges({ catalogId: 'store', catalog, table: mirror }, { keys: ['id'], initial: 'snapshot' }),
  );
  const totals = job.materializedView('report', [delta, ice], (left, right) => {
    assert.deepEqual(report(left), report(right));
    if (stage === 'interrupt') throw new Error('Simulated report failure');
    return report(left);
  });
  if (stage === 'rename' || stage === 'interrupt') {
    const expected =
      stage === 'rename' ? /Iceberg schema or name mapping changed/ : /Simulated report failure/;
    await assert.rejects(job.run(), expected);
    assert.deepEqual(job.read(totals), report(stage === 'rename' ? [original] : [original, added]));
    return { stage, rolledBack: true };
  }
  const update = await job.run({ fullRefresh: stage === 'refresh' });
  const expected =
    stage === 'first' ? [original] : stage === 'refresh' ? [original, added] : [original, added, last];
  assert.deepEqual(job.read(totals), report(expected));
  const written = update.metrics.slice(0, 2).map((m) => m.written);
  assert.deepEqual(written, stage === 'idle' ? [0, 0] : stage === 'refresh' ? [2, 2] : [1, 1]);
  return { stage, version: update.version, written };
}

async function run() {
  const root = await mkdtemp(join(tmpdir(), 'shared-replay-'));
  const owner = { id: 'publisher', admin: true };
  const token = randomUUID();
  const warehouse = join(root, 'warehouse');
  const app = await createUnityCatalog({ warehouse, authenticate: bearerTokens({ [token]: owner }) });
  let provider, server;
  const updates = [];
  async function step(stage) {
    const { stdout } = await promisify(execFile)(process.execPath, [process.argv[1], '--read', root, stage]);
    updates.push(JSON.parse(stdout));
  }
  try {
    const { port } = await app.listen();
    const admin = app.as(owner);
    await admin.create('catalogs', { name: 'retail' });
    await admin.create('schemas', { catalog_name: 'retail', name: 'sales' });
    const unity = await UnityCatalog.connect({
      workspaceUrl: 'http://127.0.0.1:' + port,
      catalog: 'retail',
      allowLocalFileIO: true,
      credentials: { authHeaders: async () => [{ key: 'Authorization', value: 'Bearer ' + token }] },
    });
    const deltaPath = join(warehouse, 'orders');
    const iceberg = { catalog: unity, table: mirror };
    const publish = () => syncDeltaToIceberg(deltaPath, { target: iceberg });
    const pair = { delta: deltaPath, iceberg };

    let delta = await createTable(deltaPath, s.struct({ id: s.long(), units: s.integer() }), {
      rows: [original],
      columnMapping: 'name',
      changeDataFeed: true,
    });
    await publish();
    const { pin } = await openMirrorPair(pair);
    await writeFile(join(root, 'close.json'), JSON.stringify(pin));

    // This recipient has access to the full orders directory and its retained history.
    provider = new SharingProvider({
      async loadLocalIceberg(location) {
        assert.equal(location, pathToFileURL(deltaPath).href);
        return unity.loadTable(mirror);
      },
    });
    server = await provider.listen();
    provider.createShare('store');
    await provider.addTable({ ...orders, format: 'delta', location: deltaPath, history: true });
    await provider.addTable({ ...orders, name: 'orders_iceberg', format: 'iceberg', location: deltaPath });
    const profile = createProfile(server.endpoint, provider.createRecipient('retailer'));
    provider.grant('store', 'retailer');
    await writeFile(join(root, 'reader.share'), JSON.stringify(profile), { mode: 0o600 });
    const client = new SharingClient(profile);
    const catalog = await connectIceberg(profile, 'store');
    const pinned = await catalog.openTable(mirror);
    await step('first');
    await assert.rejects(client.changes(orders, { startingVersion: 0, endingVersion: 1 }).next(), {
      status: 400,
    });

    delta = await delta.renameColumn('units', 'qty');
    assert.deepEqual((await openMirrorPair(pair)).pin, pin);
    await publish();
    const renamed = await openMirrorPair(pair);
    assert.equal(renamed.pin.icebergSnapshotId, pin.icebergSnapshotId);
    assert.notEqual(renamed.pin.icebergSchemaId, pin.icebergSchemaId);
    await step('rename');
    delta = await delta.append([added]);
    await publish();
    await step('refresh');

    await delta.append([last]);
    await publish();
    await step('interrupt');
    await step('retry');
    await step('idle');
    const saved = JSON.parse(await readFile(join(root, 'close.json'), 'utf8'));
    const replay = await openMirrorPair({ ...pair, pin: saved });
    assert.deepEqual(await Array.fromAsync(replay.iceberg.scan()), [original]);
    assert.deepEqual(await client.read(orders, { version: Number(replay.delta.version) }), [original]);
    assert.deepEqual(await Array.fromAsync(pinned.scan()), [original]);
    const rows = report(await client.read(orders, { maxFiles: 1 }));
    assert.deepEqual(rows, report([original, added, last]));
    assert.deepEqual(rows, report(await Array.fromAsync(catalog.scan(mirror))));
    return { updates, rows };
  } finally {
    await server?.close();
    provider?.close();
    await app.close();
    await rm(root, { recursive: true, force: true });
  }
}

const worker = process.argv[2] === '--read';
if (worker) {
  console.log(JSON.stringify(await consume(process.argv[3], process.argv[4])));
} else {
  const { updates, rows } = await run();
  for (const update of updates) {
    const state = update.rolledBack
      ? 'kept previous checkpoint'
      : 'rows written ' + update.written.join(' / ');
    console.log(update.stage, state);
  }
  console.log('Reconciled orders', rows);
}
