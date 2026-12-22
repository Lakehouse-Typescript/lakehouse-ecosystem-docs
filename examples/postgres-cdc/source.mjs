import { PostgresConnector } from 'debezium/postgres';
import { Kafka } from 'kafkajs';

const config = JSON.parse(process.env.CDC_DEMO_CONFIG);
const producer = new Kafka({ clientId: 'postgres-cdc-source', brokers: config.brokers }).producer();
const controller = new AbortController();
const stringifyJson = (value) => JSON.stringify(value, (_key, item) =>
  typeof item === 'bigint' ? JSON.rawJSON(item.toString()) : item);
process.on('message', (message) => {
  if (message === 'stop') controller.abort();
});

let connector;
try {
  await producer.connect();
  connector = await PostgresConnector.open({
    connection: config.connection,
    slotName: config.slot,
    publicationName: config.publication,
    topicPrefix: config.prefix,
    pluginName: 'pgoutput',
    publicationAutoCreateMode: 'filtered',
    tableIncludeList: [`${config.schema}\\.items`],
    statusUpdateIntervalMs: 100,
  }, config.checkpoint, {
    checkpointIdentity: `kafka:${config.topic}`,
    async writeBatch(records) {
      await producer.send({
        topic: config.topic,
        acks: -1,
        messages: records.map((record) => ({
          partition: 0,
          key: record.key === null ? null : stringifyJson(record.key),
          value: record.value === null ? null : stringifyJson(record.value),
        })),
      });
      process.send?.({ type: 'published', count: records.length });
    },
    async close() {},
  });
  await connector.run({ signal: controller.signal });
} catch (error) {
  if (!controller.signal.aborted) {
    process.send?.({ type: 'error', message: error.stack ?? String(error) });
    process.exitCode = 1;
  }
} finally {
  await connector?.close();
  await producer.disconnect();
  process.disconnect?.();
}
