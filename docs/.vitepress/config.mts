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
          { text: 'Read one Iceberg table in three languages', link: '/guides/iceberg-local' },
          { text: 'Read Delta rows with Spark and Iceberg', link: '/guides/delta-spark-iceberg' },
          { text: 'Query a local PostgreSQL server', link: '/guides/postgres-local' },
          { text: 'Record a job in Marquez', link: '/guides/openlineage-marquez' },
        ],
      },
      {
        text: 'Engineering tasks',
        items: [
          { text: 'Stream Kafka into lakehouse tables', link: '/guides/kafka-to-lakehouse' },
          { text: 'Query and refresh Iceberg tables', link: '/guides/query-iceberg' },
          { text: 'Exchange Arrow Flight data', link: '/guides/arrow-flight' },
          { text: 'Use external Python clients', link: '/guides/python-interop' },
          { text: 'Build Substrait plans', link: '/guides/substrait-plans' },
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
