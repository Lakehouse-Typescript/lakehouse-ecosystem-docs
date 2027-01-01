# Lakehouse recovery check

[Project overview](../../README.md) · [Quick start](../../README.md#quick-start) · [Features](../../FEATURES.md) · [Guide](../../GUIDE.md)

This local check sends 60,000 orders through Kafka, writes bronze and silver
Iceberg tables, and restarts the consumers after three forced exits. It checks
every order, partition offset, and customer-minute window, then rebuilds the
windows with SQL.

Use Node.js 24 and a checkout of Kafka Platform with its controller TLS test
fixtures. Set `KAFKA_TEST_TLS_DIR` to the directory containing
`controller-ca.crt` and `controller-client.key`.

```sh
npm ci --ignore-scripts
export KAFKA_TEST_TLS_DIR=/path/to/kafka-platform/test/fixtures
npm run check
```

For an independent PyIceberg check, install `pyiceberg[pyarrow]` in a Python
environment and set `PYICEBERG_PYTHON` to its interpreter before running the
check. The script uses a temporary warehouse and stops its local services when
it finishes.

To check local package builds, copy this directory and install the six tarballs
together with `npm install --strict-peer-deps --package-lock=false` followed
by their paths. Run `npm run check` from that copy.
