---
title: "Data engineering with TypeScript"
description: "Build TypeScript data pipelines with Kafka, Apache Iceberg, Delta Lake, and Spark SQL. Run local examples and check results across engines."
layout: home
hero:
  name: Lakehouse TypeScript
  text: Build streaming and SQL pipelines
  tagline: Stream Kafka events into Iceberg or Delta Lake, query tables with Spark SQL, and check each result on your machine.
  actions:
    - theme: brand
      text: Choose a task
      link: /tasks
    - theme: alt
      text: Find a package or command
      link: /packages
    - theme: alt
      text: View compatibility
      link: /compatibility
features:
  - title: Read one table two ways
    details: Write two Delta rows, query them with Spark, and check the Iceberg mirror on your machine.
    link: /guides/delta-spark-iceberg
  - title: Run a local PostgreSQL query
    details: Start a server on a temporary port and send a parameterized query from a TypeScript client.
    link: /guides/postgres-local
  - title: Stream into tables
    details: Connect Kafka consumers to Iceberg and Delta sinks with durable checkpoints and observable progress.
    link: /guides/kafka-to-lakehouse
  - title: Query current snapshots
    details: Choose Iceberg SQL, Spark SQL, or an independent SQL engine for your table workflow.
    link: /guides/query-iceberg
  - title: Exchange columnar data
    details: Query Parquet with DataFusion and read the Flight SQL report in TypeScript and Python.
    link: /guides/arrow-flight
  - title: Work across languages
    details: Follow the independent-client checks for PyIceberg, DuckDB, delta-rs, PyArrow, and librdkafka.
    link: /compatibility
---

Follow a [local example](/tasks#run-locally) or find a standalone library in the
[package map](/packages). To trace a job from input to output,
[record an OpenLineage event in Marquez](/guides/openlineage-marquez).
