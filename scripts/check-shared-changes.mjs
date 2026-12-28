import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTable, s } from 'delta-typescript';
import { defineSchema, optional, required } from 'iceberg-typescript';
import { LocalTable } from 'iceberg-typescript/table';
import { Pipeline } from 'lakeflow-typescript';
import { mergeIceberg } from 'lakeflow-typescript/iceberg';
import { sharedDeltaChanges } from 'lakeflow-typescript/sharing';
import { createProfile, SharingProvider } from 'opensharing-typescript';
import { SharingClient } from 'opensharing-typescript/client';

const root = await mkdtemp(join(tmpdir(), 'shared-orders-'));
const location = join(root, 'delta');
const mirror = join(root, 'iceberg');
const checkpoint = join(root, 'state.sqlite');
const table = { share: 'shop', schema: 'sales', name: 'orders' };
const registration = { ...table, format: 'delta', location, history: true };
const keys = ['id'];
const first = { id: 9007199254740993n, note: null };
const second = { id: first.id + 1n, note: 'paid' };
const updated = { ...first, note: '配送' };
const provider = new SharingProvider();
const server = await provider.listen();
try {
  const source = await createTable(location, s.struct({ id: s.long(), note: s.string().nullable() }), {
    changeDataFeed: true, rows: [first, second], maxRowsPerFile: 1,
  });
  await LocalTable.create(mirror, defineSchema([required('id', 'long'), optional('note', 'string')]), {
    formatVersion: 2,
  });
  provider.createShare(table.share);
  await provider.addTable(registration);
  const profile = createProfile(server.endpoint, provider.createRecipient('reader'));
  provider.grant(table.share, 'reader');

  function resume(maxFiles = 1, request = fetch) {
    const client = new SharingClient(profile, { fetch: request });
    const job = new Pipeline('replicate', { checkpoint });
    const feed = job.connect('feed', sharedDeltaChanges(client, table, {
      keys, maxCommits: 1, maxFiles, batchSize: 1,
    }));
    return {
      run: () => job.run(),
      send: () => job.deliver('mirror', feed, async rows =>
        mergeIceberg(await LocalTable.open(mirror), rows, keys)),
    };
  }
  const read = async () => (await Array.fromAsync((await LocalTable.open(mirror)).scan()))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const interrupted = resume(1, async (url, init) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith('/changes') && searchParams.has('pageToken')) {
      throw new Error('interrupted on the second change page');
    }
    return fetch(url, init);
  });
  await assert.rejects(interrupted.run(), /interrupted on the second change page/);
  assert.throws(() => new Pipeline('replicate', { checkpoint }).read('feed'), /No committed/);
  const next = await source.overwrite([updated]);
  assert.equal((await resume(2).run()).hasMore, true);
  assert.equal(await resume().send(), 2);
  assert.deepEqual(await read(), [first, second]);

  provider.revoke(table.share, 'reader');
  await assert.rejects(resume().run(), { status: 404 });
  assert.equal(await resume().send(), 0);
  provider.grant(table.share, 'reader');
  await next.append([second]);
  assert.equal((await resume().run()).hasMore, true);
  assert.equal(await resume().send(), 2);
  assert.deepEqual(await read(), [updated]);
  assert.equal((await resume().run()).hasMore, undefined);
  assert.equal(await resume().send(), 1);
  assert.deepEqual(await read(), [updated, second]);
  assert.equal((await resume().run()).metrics[0].written, 0);
  assert.equal(await resume().send(), 0);

  provider.removeTable(table);
  await provider.addTable(registration);
  await assert.rejects(resume().run(), /replaced/);
  console.log('PASS OpenSharing, Lakeflow and Iceberg across interrupted pages, overwrite, revocation and replay');
} finally {
  await server.close();
  provider.close();
  await rm(root, { recursive: true, force: true });
}
