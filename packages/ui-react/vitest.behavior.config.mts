import { defineProject } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'
import { browserCommands } from '../../tests/ui/browser-commands.mts'

const environment = process.env.VITEST_ENV
const supportedBrowsers = ['chromium', 'webkit', 'firefox'] as const

type Browser = (typeof supportedBrowsers)[number]

// Mirrors the browser setup of the other packages' configs: `VITEST_ENV=chromium` runs in Chromium.
function getBrowserConfig() {
  if (!environment) {
    return undefined
  }
  const browsers: readonly Browser[] | undefined =
    environment === 'all-browsers'
      ? supportedBrowsers
      : (supportedBrowsers as readonly string[]).includes(environment)
        ? [environment as Browser]
        : undefined
  if (!browsers) {
    return undefined
  }
  return {
    enabled: true,
    provider: playwright({ contextOptions: { timezoneId: 'UTC' } }),
    screenshotFailures: false,
    headless: true,
    instances: browsers.map((browser) => ({ browser })),
    commands: browserCommands,
  }
}

export default defineProject({
  test: {
    name: 'react-next',
    environment: 'jsdom',
    include: ['test/**/*.test.tsx'],
    globals: true,
    browser: getBrowserConfig(),
  },
})
