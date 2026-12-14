import { defineConfig } from 'vitepress';

export default defineConfig({
  title: 'Lakehouse TypeScript',
  description: 'Task guides across streaming, lakehouse storage, query, and interoperability.',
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
        text: 'Engineering tasks',
        items: [
          { text: 'Stream Kafka into lakehouse tables', link: '/guides/kafka-to-lakehouse' },
          { text: 'Query and refresh Iceberg tables', link: '/guides/query-iceberg' },
          { text: 'Exchange Arrow Flight data', link: '/guides/arrow-flight' },
          { text: 'Use external Python clients', link: '/guides/python-interop' },
          { text: 'Build Substrait plans', link: '/guides/substrait-plans' },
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
