import { defineConfig } from 'vitepress';

export default defineConfig({
  title: 'Lakehouse TypeScript',
  description: 'Build TypeScript data pipelines with Kafka, Apache Iceberg, Delta Lake, and Spark SQL. Run local examples and check results across engines.',
  themeConfig: {
    nav: [
      { text: 'Tasks', link: '/tasks' },
      { text: 'Packages', link: '/packages' },
      { text: 'Compatibility', link: '/compatibility' },
      { text: 'Architecture', link: '/architecture' },
    ],
    sidebar: [
      {
        text: 'Start here',
        items: [
          { text: 'Choose a task', link: '/tasks' },
          { text: 'Package map', link: '/packages' },
          { text: 'Compatibility matrix', link: '/compatibility' },
          { text: 'Shared contracts', link: '/architecture' },
        ],
      },
      {
        text: 'Local examples',
        items: [
          { text: 'Connect independent packages', link: '/guides/independent-packages' },
          { text: 'Maintain a live sales dashboard', link: '/guides/lakehouse-engines' },
          { text: 'Trace a vector search', link: '/guides/traced-search' },
          { text: 'Train and serve delivery models', link: '/guides/feature-serving' },
          { text: 'Check order eligibility and live features', link: '/guides/order-eligibility' },
          { text: 'Read one Iceberg table in three languages', link: '/guides/iceberg-local' },
          { text: 'Replay a Delta and Iceberg publication', link: '/guides/publication-replay' },
          { text: 'Search one ledger export', link: '/guides/ledger-search' },
          { text: 'Replay a shipment export', link: '/guides/shipment-replay' },
          { text: 'Resume an order sync', link: '/guides/order-changes' },
          { text: 'Replay orders across schema versions', link: '/guides/evolving-orders' },
          { text: 'Run one order query in two engines', link: '/guides/portable-orders' },
          { text: 'Read Delta rows with Spark and Iceberg', link: '/guides/delta-spark-iceberg' },
          { text: 'Query a local PostgreSQL server', link: '/guides/postgres-local' },
          { text: 'Trace a paid order across ten packages', link: '/guides/order-lineage' },
          { text: 'Record a job in Marquez', link: '/guides/openlineage-marquez' },
        ],
      },
      {
        text: 'Engineering tasks',
        items: [
          { text: 'Stream Kafka into lakehouse tables', link: '/guides/kafka-to-lakehouse' },
          { text: 'Query and refresh Iceberg tables', link: '/guides/query-iceberg' },
          { text: 'Serve Parquet over Flight SQL', link: '/guides/arrow-flight' },
          { text: 'Use external Python clients', link: '/guides/python-interop' },
          { text: 'Build Substrait plans', link: '/guides/substrait-plans' },
          { text: 'Reopen a saved S3 report', link: '/guides/snapshot-query' },
          { text: 'Explore Iceberg with MCP', link: '/guides/explore-iceberg-with-mcp' },
          { text: 'Run stateful stream jobs', link: '/guides/flink-streams' },
        ],
      },
    ],
    search: { provider: 'local' },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/Lakehouse-Typescript' },
    ],
  },
});
