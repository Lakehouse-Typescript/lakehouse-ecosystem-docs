import { Kafka, logLevel } from 'kafkajs';
import { RestCatalog } from 'iceberg-typescript/rest';
import {
  StreamExecutionEnvironment,
  FileCheckpointStorage,
  WatermarkStrategy,
  kafkaSource,
} from 'flink-typescript';
import { restIcebergCheckpointedAppendSink } from 'flink-typescript/iceberg';
const e = process.env;
const catalog = await RestCatalog.connect(e.REVIEW_REST, {
  token: e.REVIEW_TOKEN,
  allowLocalFileIO: true,
});
const kafka = new Kafka({
  brokers: [e.REVIEW_BROKER],
  logLevel: logLevel.ERROR,
});
const source = kafkaSource({
  topics: [e.REVIEW_TOPIC],
  fromBeginning: true,
  createConsumer: () =>
    kafka.consumer({
      groupId: 'review-silver',
      sessionTimeout: 8000,
      heartbeatInterval: 1000,
    }),
  deserialize: ({ message }) => JSON.parse(message.value.toString()),
});
const env = new StreamExecutionEnvironment().enableCheckpointing({
  intervalMs: 700,
  storage: new FileCheckpointStorage(e.REVIEW_CHECKPOINTS),
});
const strategy = WatermarkStrategy.forBoundedOutOfOrderness(
  0,
).withTimestampAssigner((row) => row.event_ms);
env
  .fromSource(source, strategy, 'orders')
  .uid('orders-source')
  .filter((row) => !row.sentinel)
  .keyBy((row) => row.customer)
  .windowTumbling(60000)
  .process({
    process(customer, ctx, records, out) {
      let total = 0n,
        n = 0n;
      for (const row of records) {
        total += BigInt(row.cents);
        n++;
      }
      out.collect({
        customer,
        window_start: BigInt(ctx.window().start),
        total,
        n,
      });
    },
  })
  .sinkTo(
    restIcebergCheckpointedAppendSink(
      catalog,
      { namespace: ['review'], name: 'silver' },
      { jobId: 'review-silver', sinkId: 'silver-writer' },
    ),
  );
const stop = new AbortController();
process.once('SIGTERM', () => stop.abort());
try {
  await env.execute('review-silver', { signal: stop.signal });
} catch (err) {
  if (!stop.signal.aborted) {
    console.error(err.stack);
    process.exitCode = 1;
  }
}
