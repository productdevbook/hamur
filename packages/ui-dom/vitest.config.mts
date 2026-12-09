import { playwright } from '@vitest/browser-playwright'
import { defineProject } from 'vitest/config'

// Dom modules must import without a DOM (server rendering), so this project runs in Node.
// `VITEST_ENV=chromium` runs it in Chromium, for the tests guarded by `isJSDOM`.
export default defineProject({
  define:
    process.env.VITEST_ENV === 'chromium'
      ? { 'process.env.NODE_ENV': JSON.stringify('test') }
      : undefined,
  test: {
    name: '@hamur/ui-dom',
    environment: 'node',
    // The first import of a module transforms its whole graph, which can be slow cold.
    testTimeout: 60000,
    include: ['test/**/*.test.ts'],
    browser:
      process.env.VITEST_ENV === 'chromium'
        ? {
            enabled: true,
            provider: playwright({ contextOptions: { timezoneId: 'UTC' } }),
            headless: true,
            screenshotFailures: false,
            instances: [{ browser: 'chromium' }],
          }
        : undefined,
  },
})
