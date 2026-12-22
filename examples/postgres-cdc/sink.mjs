import { Kafka } from 'kafkajs';
import { RestCatalog } from 'iceberg-typescript/rest';
import { IcebergSinkAdapter, KafkaLakehouseSink, kafkaJsOffsetBounds, runKafkaJsSink } from 'lakehouse-kafka';

const config = JSON.parse(process.env.CDC_DEMO_CONFIG);
const kafka = new Kafka({ clientId: 'postgres-cdc-iceberg', brokers: config.brokers });
const admin = kafka.admin();
const consumer = kafka.consumer({ groupId: config.group, sessionTimeout: 6_000, heartbeatInterval: 1_000 });
const controller = new AbortController();
process.on('message', (message) => {
  if (message === 'stop') controller.abort();
});

try {
  await admin.connect();
  const catalog = await RestCatalog.connect(config.catalog, { token: config.token, allowLocalFileIO: true });
  const source = { topic: config.topic, groupId: config.group, topicIdentity: config.topic };
  const adapter = new IcebergSinkAdapter(catalog, config.events, source);
  const writeBatch = adapter.writeBatch.bind(adapter);
  adapter.writeBatch = async (...args) => {
    const result = await writeBatch(...args);
    if (config.crashAfterCommit && result.insertedRows > 0) {
      process.send?.({ type: 'iceberg-committed', rows: result.insertedRows });
      await new Promise(() => {});
    }
    return result;
  };
  const sink = new KafkaLakehouseSink(source, [{
    adapter,
    mapRecord(record) {
      if (record.key == null) return undefined;
      const key = JSON.parse(Buffer.from(record.key).toString('utf8'));
      const value = record.value === null ? null : JSON.parse(Buffer.from(record.value).toString('utf8'));
      if (value !== null && !['r', 'c', 'u', 'd'].includes(value.op)) return undefined;
      const row = value?.after ?? value?.before ?? key;
      return {
        id: row.id,
        name: value?.after?.name ?? null,
        op: value?.op ?? 't',
        kafka_offset: BigInt(record.offset),
      };
    },
  }], { writerEpoch: 1n });
  await runKafkaJsSink(consumer, sink, {
    signal: controller.signal,
    maxBatchWaitMs: 0,
    fetchOffsetBounds: kafkaJsOffsetBounds(admin),
  });
} catch (error) {
  if (!controller.signal.aborted) {
    process.send?.({ type: 'error', message: error.stack ?? String(error) });
    process.exitCode = 1;
  }
} finally {
  await admin.disconnect();
  process.disconnect?.();
}
