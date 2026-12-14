# Exchange Arrow Flight data

`arrow-flight` exposes Flight clients and servers over gRPC. Arrow schemas in
`FlightInfo` use the schema-message helper, while record batches travel as
Flight data messages.

```ts
import { tableFromArrays } from 'apache-arrow';
import { flightSchemaToIpc } from 'arrow-flight';

const table = tableFromArrays({ id: new Int32Array([1, 2]) });
const schemaBytes = flightSchemaToIpc(table.schema);
```

Use `FlightClient.doGetBatches()` to consume decoded batches, or
`doGetEndpointBatches()` to follow endpoint locations. Server handlers can
return streaming results and surface their gRPC status to clients.

The [package guide](https://github.com/Lakehouse-Typescript/arrow-flight)
includes the full client/server example. The [PyArrow workflow](/compatibility)
checks schema and batch interoperability with an independent Python client.
