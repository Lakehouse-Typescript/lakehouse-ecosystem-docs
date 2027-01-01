---
title: "Test TypeScript data services with Python clients"
description: "Check Apache Iceberg, Delta Lake, Arrow Flight, and Kafka interoperability with PyIceberg, DuckDB, delta-rs, PyArrow, and librdkafka."
---

# Use external Python clients

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

The catalog and data packages include independent-client workflows for
PyIceberg, PyArrow, DuckDB, delta-rs, and librdkafka. These checks exercise
format and protocol boundaries through actual client libraries.

## Connect PyIceberg to an Iceberg REST catalog

The `iceberg-catalog` interoperability workflow starts the TypeScript REST
catalog, uses PyIceberg to create and append to a table, then reads the result
through TypeScript. The same workflow prints the PyIceberg and PyArrow versions
used in CI.

## Choose the matching boundary check

| Data path | Independent client |
| --- | --- |
| Flight schema and record batches | PyArrow Flight |
| REST catalog create/write/read | PyIceberg |
| Iceberg data and delete files | DuckDB |
| Delta transaction and table parity | delta-rs and Spark |
| Kafka idempotent producer protocol | confluent-kafka / librdkafka |

See the [compatibility matrix](/compatibility) for the workflow locations,
dependency versions, and event triggers.
