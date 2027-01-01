---
title: "Stream Kafka records to Iceberg and Delta Lake"
description: "Connect a TypeScript Kafka consumer to Iceberg and Delta Lake sinks and use table checkpoints to resume ingestion after a restart."
---

# Stream Kafka into lakehouse tables

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Use `lakehouse-kafka` to connect a Kafka consumer to Iceberg and Delta sink
adapters. The consumer commits table checkpoints before Kafka group offsets, so
the saved table position guides replay after a process restart.

## Choose the source client

- Use the `kafka-platform` consumer when the workflow also runs the
  TypeScript Kafka platform.
- Use KafkaJS when the source is already managed by KafkaJS.

Both adapters use the same sink runner and checkpoint model. The
[configuration guide](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/docs/configuration.md)
covers starting offsets, batch size, retry behavior, progress callbacks, and
table commit conflicts.

## Add table destinations

An Iceberg sink uses a catalog connection from `iceberg-typescript` or
`iceberg-catalog`. A Delta sink uses a `delta-typescript` table adapter. Each
mapping function returns a row shaped for its table schema.

For a local Kafka-to-Iceberg-and-Delta walkthrough, follow the
[local workflow guide](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/docs/local-workflow.md).
It includes package installation, local file IO, table creation, sink
configuration, progress reporting, and restart behavior.

## Run as an independent npm consumer

The `lakehouse-kafka` CI workflow packs the package, installs it in a fresh npm
project, and runs a Kafka consumer against the published dependency set. See
the [compatibility matrix](/compatibility) for the dependency versions and
workflow link.
