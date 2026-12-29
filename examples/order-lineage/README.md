# Follow an order from Flink to Flight SQL

Run `./run-local.sh` with Node.js 22.19+ and the sibling checkouts listed in the script. Install each checkout’s development dependencies first. The helper builds the packages and runs the example from a temporary installation.

[orders.mjs](orders.mjs) publishes a Flink changelog through RocksDB and reads each page through a fresh Lakeflow pipeline. [models.mjs](models.mjs) builds dbt models from those orders, verifies the Flight SQL output and checks the lineage in Marquez.

Follow the [walkthrough](../../docs/guides/order-lineage.md) for expected results and the retry checks.
