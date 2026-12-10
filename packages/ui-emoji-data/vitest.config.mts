import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: '@hamur/emoji-data',
    environment: 'node',
    testTimeout: 60000,
    include: ['test/**/*.test.ts'],
    globalSetup: ['./test/global-setup.ts'],
    typecheck: {
      enabled: process.argv.some((arg) => arg.startsWith('--typecheck')),
      include: ['test/**/*.test-d.ts'],
      tsconfig: 'tsconfig.json',
    },
  },
})
