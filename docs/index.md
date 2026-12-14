---
layout: home
hero:
  name: Lakehouse TypeScript
  text: Build data workflows across packages
  tagline: Start from a task, then follow the packages and compatibility checks that support it.
  actions:
    - theme: brand
      text: Choose a task
      link: /tasks
    - theme: alt
      text: View compatibility
      link: /compatibility
features:
  - title: Stream into tables
    details: Connect Kafka consumers to Iceberg and Delta sinks with durable checkpoints and observable progress.
    link: /guides/kafka-to-lakehouse
  - title: Query current snapshots
    details: Choose Iceberg SQL, Spark SQL, or an independent SQL engine for your table workflow.
    link: /guides/query-iceberg
  - title: Exchange columnar data
    details: Serve and consume Arrow Flight data with schema framing that works with PyArrow.
    link: /guides/arrow-flight
  - title: Work across languages
    details: Follow the independent-client checks for PyIceberg, DuckDB, delta-rs, PyArrow, and librdkafka.
    link: /compatibility
---

The package map connects focused libraries into practical workflows. Each task
page links to package documentation and the compatibility checks that exercise
the same path.
