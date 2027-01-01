---
title: "Search one ledger export"
description: "Export one Arrow stream from ClickHouse, retry a Doris load and verify a Lance vector match in SQL."
---

# Search one ledger export

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

A finance team wants to search past transactions by similarity and check each
match against its ledger. Both queries need the same close, even when new
transactions arrive. Airflow downloads a single ClickHouse result and gives
two tasks the same file. Doris stores the accounting rows. Lance indexes the
embeddings and sends the closest transaction back to ClickHouse.

## Run the example

Use Bash, npm and Node.js 22.19 or later. Put the checkouts listed in
`run-local.sh` beside the docs checkout and install their development
dependencies. The helper builds them, installs the packages together in a
temporary directory and runs both programs on loopback.

```sh
cd examples/ledger-search
./run-local.sh
```

The first program, `ledger.mjs`, checks this result after a simulated lost
acknowledgement from the warehouse.

```text
Doris attempts [ 'Success', 'Label Already Exists' ]
Lance match verified in SQL { rows: 3, id: '9007199254740994', amount: '-23.0001', distance: 0 }
```

## Share one export between two tasks

In the extract task, an Airflow HTTP connection points to ClickHouse.
The query writes three rows across two Arrow batches. The hook stages the
response next to its destination and publishes the completed file atomically.

```ts
const http = new HttpHook({ httpConnId: 'clickhouse' });
return http.downloadFile('/', join(root, 'close.arrows'), {
  body: `SELECT * FROM ledger ORDER BY id
    SETTINGS output_format_arrow_record_batch_size=2, output_format_arrow_string_as_string=1
    FORMAT ArrowStream`,
  maxBytes: 1024 * 1024,
  signal,
});
```

Airflow saves the path, byte count, content type and ETag in XCom. Both tasks
read the receipt with `xcom.pull('extract')`. For a distributed deployment, give
every worker access to the same directory. Choose a unique file path and
a stable load label for each immutable export. Keep the file until both tasks
and any retries have finished.

## Retry the warehouse write

The example opens the file in 127-byte chunks so Arrow messages cross chunk
boundaries. Doris reads batches into a table with a duplicate key. That makes
a second application of the same export visible in the row count.

```ts
const result = await db.streamLoad('ledger', createReadStream(file.path), {
  format: 'arrowstream',
  label: 'ledger_close_1',
});
```

The first attempt commits three rows and then simulates an interruption.
Airflow retries with the same label. The task checks both `Label Already Exists`
and `FINISHED` and the final query confirms exactly three rows. This retry
guarantee belongs to the Doris load. Each destination commits independently.

## Return a match to SQL

ClickHouse exports `Array(Float32)` as an Arrow list. Set the expected width
to promote that list to a fixed-size vector. Lance validates the coordinates
before publishing the dataset. This example reads the complete IPC input
into memory for the vector write.

```ts
const dataset = await createLanceDataset(storage, await readFile(file.path), {
  vectorDimensions: { embedding: 3 },
});
const field = dataset.schema.find((f) => f.name === 'embedding').id;
const indexed = await createLanceIvfFlatIndex(storage, field, { numPartitions: 1 });
const hits = await indexed.searchVector(field, [0, 1, 0], { k: 1, nprobes: 1 });
await http.run('/', {
  query: new URLSearchParams({ query: 'INSERT INTO matches FORMAT ArrowStream' }),
  body: tableToIPC(hits, 'stream'),
});
```

The final task looks up the match in Doris by its 64-bit ID. It checks the
scale-four amount, a null label and the timestamp one microsecond before the
Unix epoch. The program also reads the row back from ClickHouse, including
the fixed-size vector and its distance.

## Relay a response directly

For a single destination, `wire.mjs` forwards the ClickHouse response body and
its content type to the Doris HTTP Stream Load endpoint. It exercises both
`application/vnd.apache.arrow.stream` and `application/vnd.apache.arrow.file`,
then reads the rows through the MySQL protocol. The stream carries UTF-8
strings and the file carries UTF-8 bytes in a binary column. Both paths
return the same text, including `Zürich`. The HTTP endpoint buffers
requests up to `maxBodyBytes`. Use embedded Stream Load with an async iterable
to feed Arrow streams a batch at a time.
