---
title: "Read one Iceberg table in Go, TypeScript and C#"
description: "Write two rows with Go SQL and read the same local Iceberg snapshot from Node.js and .NET, preserving nulls and 64-bit IDs."
---

# Read one Iceberg table in Go, TypeScript and C#

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Go SQL writes a local Iceberg table. The TypeScript library and the C# CLI
each open that table directly. The programs share the metadata, manifests
and Parquet files on disk. You can run either reader on its own.

The two rows check different parts of the conversion. The first has a null
`kind`. The second has the ID `9007199254740993`, one more than 2⁵³.
Use a JavaScript `bigint` to preserve every digit.

## Write the table

Start in the documentation checkout with `iceberg-go-sql` beside it.
Use Go 1.26.3 or later. Keep this shell open for the reader commands.

```sh
root=$(cd .. && pwd)
example="$PWD/examples/iceberg-local"
demo=$(mktemp -d)
mkdir "$demo/warehouse"
table="$demo/warehouse/db/events"
(cd "$root/iceberg-go-sql" && go run -mod=readonly "$example/write.go" "$demo/warehouse")
```

The writer creates the `db` namespace and the `events` table. It prints
`[[1 <nil>] [9007199254740993 purchase]]` after reading the rows back in
ID order. Use a fresh temporary directory for each run of the writer.

## Read with TypeScript

With Node.js 24 and a sibling `iceberg-typescript` checkout, install a local
archive in the example directory. The reader checks both rows with strict
equality, sorting by ID so the result is independent of file order.

```sh
(cd "$root/iceberg-typescript" && npm ci && npm pack --pack-destination "$demo")
cp "$example/read.mjs" "$demo/"
(
  cd "$demo" || exit 1
  printf '%s\n' '{"private":true,"type":"module"}' > package.json
  npm install ./iceberg-typescript-*.tgz && node read.mjs "$table"
)
```

```text
[ [ 1n, null ], [ 9007199254740993n, 'purchase' ] ]
```

## Read with C#

With the .NET 10 SDK and a sibling `iceberg-csharp` checkout, select the
same two columns from the table directory.

```sh
dotnet run --project "$root/iceberg-csharp/src/Iceberg.Cli" -c Release -- read "$table" --columns id,kind
```

```text
id | kind
1 | null
9007199254740993 | purchase
(2 row(s))
```

Run either reader again to inspect the same snapshot. Keep the warehouse
at its original path while using it, since the metadata records file locations.
When you finish, the temporary directory in `$demo` holds the example files
and the local npm installation.

## Exchange tables in both directions

Use Node.js 24 and the .NET 10 SDK with a sibling `iceberg-csharp` checkout.
After installing the TypeScript archive above, run the exchange in the same shell.

```sh
cp "$example/exchange.mjs" "$demo/"
node "$demo/exchange.mjs" "$root/iceberg-csharp"
```

C# writes Avro, Parquet and ORC tables for Iceberg versions 1, 2 and 3.
TypeScript reads 45 historical snapshots, including a column addition,
partition deletes, position deletes and deletion vectors. It checks row IDs,
categories, decimal values and timestamps at each step.

TypeScript then writes nine tables and the C# CLI checks the results. Each
table contains adjacent 64-bit IDs, a null, Japanese text, a negative
decimal with 38 digits and timestamps on both sides of the Unix epoch.
The example uses `1969-12-31T23:59:58.999999Z` for all three formats.
For instants in the final fractional second before 1970, choose Parquet
or Avro to retain precision across Java ORC readers.

Each format prints a confirmation after both directions pass. The example
uses a fresh temporary warehouse and removes it when the run finishes.
