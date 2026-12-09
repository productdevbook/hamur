import { defineProject } from 'vitest/config'

// Core has no DOM: its handlers take plain event objects, so the tests run in Node.
export default defineProject({
  test: {
    name: '@hamur/ui-core',
    environment: 'node',
    // The first import of a module transforms its whole graph, which can be slow cold.
    testTimeout: 60000,
    include: ['test/**/*.test.ts'],
    // `--typecheck` adds the type tests (`*.test-d.ts`). Vitest does not pass the flag on to a
    // project, so the project reads it.
    typecheck: {
      enabled: process.argv.some((arg) => arg.startsWith('--typecheck')),
      include: ['test/**/*.test-d.ts'],
      tsconfig: 'tsconfig.json',
    },
  },
})
