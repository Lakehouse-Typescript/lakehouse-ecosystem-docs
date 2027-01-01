---
title: "Build Substrait query plans in TypeScript"
description: "Build a Substrait projection in TypeScript and use an emit mapping to select and order fields for the next relation."
---

# Build Substrait plans

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Substrait relations preserve the semantics defined by the specification. A
Project appends its expressions to the input fields; its `emit` mapping selects
and orders the fields returned from the relation.

```ts
import { emitFields, fieldReference, project } from 'substrait';

const relation = project(input, [fieldReference(0), fieldReference(1)], {
  common: emitFields([2, 3]),
});
```

This selects the two newly projected fields after the input fields. The
[Substrait package example](https://github.com/Lakehouse-Typescript/substrait/blob/main/README.md)
shows the complete plan and serialization flow.

[Run one order query in two engines](/guides/portable-orders) to compare
native Velox execution and DataFusion SQL over the same Arrow file.
