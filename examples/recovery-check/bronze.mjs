import { Kafka, logLevel } from 'kafkajs';
import { RestCatalog } from 'iceberg-typescript/rest';
import {
  IcebergSinkAdapter,
  KafkaLakehouseSink,
  runKafkaJsSink,
  kafkaJsOffsetBounds,
} from 'lakehouse-kafka';
const e = process.env,
  token = e.REVIEW_TOKEN;
const catalog = await RestCatalog.connect(e.REVIEW_REST, {
  token,
  allowLocalFileIO: true,
});
const kafka = new Kafka({
  brokers: [e.REVIEW_BROKER],
  logLevel: logLevel.ERROR,
});
const admin = kafka.admin();
await admin.connect();
const source = {
  topic: e.REVIEW_TOPIC,
  groupId: 'review-bronze',
  topicIdentity: 'review-orders-v1',
};
const sink = new KafkaLakehouseSink(
  source,
  [
    {
      adapter: new IcebergSinkAdapter(
        catalog,
        { namespace: ['review'], name: 'bronze' },
        source,
      ),
      mapRecord(record) {
        const row = JSON.parse(Buffer.from(record.value).toString());
        if (row.sentinel) return undefined;
        return {
          id: BigInt(row.id),
          customer: row.customer,
          cents: BigInt(row.cents),
          event_ms: BigInt(row.event_ms),
          partition: record.partition,
          offset: BigInt(record.offset),
        };
      },
    },
  ],
  { writerEpoch: 1n },
);
const stop = new AbortController();
process.once('SIGTERM', () => stop.abort());
try {
  await runKafkaJsSink(
    kafka.consumer({
      groupId: source.groupId,
      sessionTimeout: 8000,
      heartbeatInterval: 1000,
    }),
    sink,
    {
      signal: stop.signal,
      initialOffset: 'earliest',
      fetchOffsetBounds: kafkaJsOffsetBounds(admin),
      maxBatchWaitMs: 100,
      maxBufferedRecords: 1000,
      onProgress: (r) =>
        console.log('bronze batch', r.statuses.get('iceberg')?.insertedRows),
    },
  );
} catch (err) {
  if (!stop.signal.aborted) {
    console.error(err.stack);
    process.exitCode = 1;
  }
} finally {
  await admin.disconnect();
}
