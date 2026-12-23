import { playwright } from '@vitest/browser-playwright'
import { defineProject } from 'vitest/config'
import { browserCommands } from '../../tests/ui/browser-commands.mts'

const browsers = ['chromium', 'webkit', 'firefox'] as const
const environment = process.env.VITEST_ENV
const instances = browsers
  .filter((browser) => environment === browser || environment === 'all-browsers')
  .map((browser) => ({ browser }))

// Dom modules must import without a DOM (server rendering), so this project runs in Node.
// `VITEST_ENV` (a browser's name or `all-browsers`) runs it in a browser, for the tests guarded by
// `isJSDOM`.
export default defineProject({
  define: instances.length > 0 ? { 'process.env.NODE_ENV': JSON.stringify('test') } : undefined,
  test: {
    name: '@hamur/ui-dom',
    environment: 'node',
    // The first import of a module transforms its whole graph, which can be slow cold.
    testTimeout: 60000,
    include: ['test/**/*.test.ts'],
    browser:
      instances.length > 0
        ? {
            enabled: true,
            provider: playwright({ contextOptions: { timezoneId: 'UTC' } }),
            headless: true,
            screenshotFailures: false,
            instances,
            commands: browserCommands,
          }
        : undefined,
  },
})
