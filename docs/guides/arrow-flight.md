---
title: "Apache Arrow Flight with TypeScript and gRPC"
description: "Encode an Arrow schema as an IPC message in Node.js and see how Flight clients and servers exchange record batches over gRPC."
---

# Exchange Arrow Flight data

`arrow-flight` exposes Flight clients and servers over gRPC. Arrow schemas in
`FlightInfo` use the schema-message helper, while record batches travel as
Flight data messages.

In an empty directory, install both packages.

```sh
npm install arrow-flight apache-arrow
```

Save `schema.mjs` and run `node schema.mjs`. It prints `true` when the schema
has been encoded into a nonempty IPC message.

```js
import { tableFromArrays } from 'apache-arrow';
import { flightSchemaToIpc } from 'arrow-flight';

const table = tableFromArrays({ id: new Int32Array([1, 2]) });
const schemaBytes = flightSchemaToIpc(table.schema);
console.log(schemaBytes.byteLength > 0);
```

Use `FlightClient.doGetBatches()` to consume decoded batches, or
`doGetEndpointBatches()` to follow endpoint locations. Server handlers can
return streaming results and surface their gRPC status to clients.

The [package guide](https://github.com/Lakehouse-Typescript/arrow-flight)
includes the full client/server example. The [PyArrow workflow](/compatibility)
checks schema and batch interoperability with an independent Python client.
