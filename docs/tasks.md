# Choose a task

Start with the outcome you need. The package map shows each library's role, and
the compatibility matrix lists the independent clients used by CI.

| Task | Start here | Main packages |
| --- | --- | --- |
| Move Kafka records into Iceberg and Delta tables | [Stream Kafka into lakehouse tables](/guides/kafka-to-lakehouse) | `lakehouse-kafka`, `kafka-platform`, `iceberg-catalog`, `iceberg-typescript`, `delta-typescript` |
| Query a current Iceberg snapshot | [Query and refresh Iceberg tables](/guides/query-iceberg) | `iceberg-sql`, `spark-sql`, `iceberg-typescript` |
| Exchange schema and record batches over Flight | [Exchange Arrow Flight data](/guides/arrow-flight) | `arrow-flight`, `parquet-typescript` |
| Explore an Iceberg table from an MCP client | [Explore Iceberg with MCP](/guides/explore-iceberg-with-mcp) | `lakehouse-mcp`, `iceberg-typescript`, `iceberg-sql` |
| Read a REST catalog from Python | [Use external Python clients](/guides/python-interop) | `iceberg-catalog`, `iceberg-typescript`, `iceberg-sql` |
| Construct an interoperable relational plan | [Build Substrait plans](/guides/substrait-plans) | `substrait`, `iceberg-sql` |
| Process event-time streams with saved state | [Run stateful stream jobs](/guides/flink-streams) | `flink-typescript`, `lakehouse-kafka` |

## Follow the data path

For a streaming workload, identify the Kafka source, choose a table sink,
configure checkpoints, and select a query engine for downstream reads. The
[package map](/packages) shows how the components fit together; the
[compatibility matrix](/compatibility) points to the independent-client checks.
