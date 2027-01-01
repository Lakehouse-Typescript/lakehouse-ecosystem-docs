---
title: "Stateful stream processing with Flink TypeScript"
description: "Use event-time windows, managed state, and persistent checkpoints to process late records and resume a TypeScript stream after a restart."
---

# Run stateful stream jobs

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

`flink-typescript` provides stream sources and transformations, event-time
windows, managed state, and checkpoint storage. Keep the checkpoint directory
on persistent storage when a job should resume after a process restart.

For windowed aggregations, use the updated result for a key when a late record
changes an earlier window total. The Flink guides show how to apply revisions
so each window result counts once.

Start with the [standalone npm guide](https://github.com/Lakehouse-Typescript/flink-typescript/blob/main/README.md),
then see [checkpoint storage](https://github.com/Lakehouse-Typescript/flink-typescript/blob/main/docs/checkpoints.md)
and [window behavior](https://github.com/Lakehouse-Typescript/flink-typescript/blob/main/docs/windows.md).
