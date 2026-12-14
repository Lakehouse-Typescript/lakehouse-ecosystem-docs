# Lakehouse TypeScript ecosystem docs

Task-based documentation and a compatibility matrix for the TypeScript
streaming, lakehouse, query, and interoperability packages.

## Run the site locally

```sh
npm ci
npm run docs:dev
```

Build and preview the static site with:

```sh
npm run docs:build
npm run docs:preview
```

The site uses VitePress 1.6.4 and its built-in local search. Package-level
guides remain the detailed reference for each library; this site organizes
those capabilities around end-to-end engineering tasks.
