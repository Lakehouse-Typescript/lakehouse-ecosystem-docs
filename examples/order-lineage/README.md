# Follow an order from Flink to Flight SQL

[Project overview](../../README.md) · [Quick start](../../README.md#quick-start) · [Features](../../FEATURES.md) · [Guide](../../GUIDE.md)

Run `./run-local.sh` with Node.js 22.19+ and the sibling checkouts listed in the script. Install each checkout’s development dependencies first. The helper builds the packages and runs the example from a temporary installation.

[orders.mjs](orders.mjs) publishes a Flink changelog through RocksDB and reads each page through a fresh Lakeflow pipeline. [models.mjs](models.mjs) runs two steps in sequence. [report.mjs](report.mjs) builds the dbt models and verifies the Flight SQL output. After that process exits, [trace.mjs](trace.mjs) reads the dbt artifacts and checks the lineage in Marquez. The two steps share a temporary project directory.

Follow the [walkthrough](../../docs/guides/order-lineage.md) for expected results and the retry checks.
