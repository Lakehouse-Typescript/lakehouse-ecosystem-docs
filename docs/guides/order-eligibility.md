---
title: "Check order eligibility and live features"
description: "Filter a versioned export, calculate a share per order and check live lookups against a SQL report."
---

# Check order eligibility and live features

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Six orders arrive in an HTTP export. Two entries in the blocklist refer to
the same account, and one order has a guest checkout. The report keeps five
eligible orders and checks the values served to the dispatch application.

## Run locally

Use Node.js 24 and npm. Place the docs checkout beside `opendal-typescript`,
`sqlglot-typescript`, `seatunnel-typescript`, `datafusion-typescript` and
`chronon-typescript`. Run `npm ci` in each library, then run this command
from the docs checkout.

```sh
./examples/order-eligibility/run-local.sh
```

The script packs the five libraries, installs them in a temporary directory
and runs `examples/order-eligibility/report.mjs`. The export and feature
service use local loopback ports. Both close after their requests finish.

| Order | Share | Nearby orders |
| ---: | ---: | ---: |
| 20 | 2.5 | 3 |
| 30 | 3.5 | 2 |
| 40 | 4.5 | 1 |
| 50 | 5.5 | 2 |
| 60 | 6.5 | 2 |

## Follow order 20

1. OpenDAL catches a stale ETag from the worker. The worker selects the current
   export and reads the snapshot identified by its ETag.
2. SQLGlot translates the DuckDB anti-join to SQLite. Account 2 qualifies.
   The guest order also qualifies because SQL equality treats its null account
   as distinct from every blocklist entry.
3. SeaTunnel uses the estimate of 5 when the actual weight is missing. Dividing
   by two gives each courier a share of 2.5.
4. DataFusion counts scores from 120 through 130. The three scores 120, 125
   and 127 qualify. The two orders awaiting a score form their own group.
5. Chronon serves all five lookups in one request. The example compares both
   features for each order with the SQL report before printing the table.
