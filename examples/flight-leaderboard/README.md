# A live sales leaderboard over Flight SQL

[Project overview](../../README.md) · [Quick start](../../README.md#quick-start) · [Features](../../FEATURES.md) · [Guide](../../GUIDE.md)

Kyoto and Lima share second place. A paid sale in Paris then changes the standings. Read both versions from the same RocksDB instance.

## Run it

Use Node.js 22.19 or later and npm. Place the seven checkouts below next to this documentation repository and install their development dependencies. From this directory run the helper to build the checkouts, install their local packages together and run the example in a temporary directory.

```sh
./run-local.sh
```

```text
Tied standings (cents) 1. Oslo 1200 | 2. Kyoto 1100 | 2. Lima 1100
Live standings (cents) 1. Paris 1450 | 2. Oslo 1200
```

## Follow one order

1. `avro-typescript` writes the orders as transferable chunks. `parquet-typescript` stores the decoded records in a temporary Parquet file.
2. `datafusion-typescript` selects paid orders and sorts by arrival. This gives the same input order on each run. Berlin's unpaid order stays in the file.
3. `arrow-flight` serves this report over a loopback Flight SQL connection. `arrow-typescript` decodes batches as they arrive.
4. `flink-typescript` consumes the async iterable. Its rank query emits inserts and deletes for the first two places, including ties.
5. `rocksdb-typescript` applies changes by shop. A snapshot preserves the tie, even after Paris takes first place and Oslo moves to second.

[The example](leaderboard.mjs) uses one order per shop and integer cents. It checks both standings, closes each resource and removes its temporary file. The sibling packages need only their local build tools. The example starts the gRPC server and uses an in-memory key-value store.
