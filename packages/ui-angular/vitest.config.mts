import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { configDefaults, defineProject } from 'vitest/config'
import angular from '@analogjs/vite-plugin-angular'
import { playwright } from '@vitest/browser-playwright'
import { browserCommands } from '../../tests/ui/browser-commands.mts'

const DIR = dirname(fileURLToPath(import.meta.url))
const environment = process.env.VITEST_ENV
const supportedBrowsers = ['chromium', 'webkit', 'firefox'] as const

type Browser = (typeof supportedBrowsers)[number]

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
  // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache, so parallel runs cannot share one.
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  oxc: false,
  plugins: [
    // The spec configuration also compiles the showcase's examples (`test/ssr.showcase.test.ts`).
    angular({ jit: true, tsconfig: resolve(DIR, 'tsconfig.spec.json'), workspaceRoot: DIR }),
  ],
  resolve: {
    // The showcase's examples (`test/ssr.showcase.test.ts`) import the entry points by name.
    alias: [{ find: /^@hamur\/ui-angular\/(.*)$/, replacement: resolve(DIR, 'src/$1') }],
  },
  test: {
    name: 'angular',
    environment: 'jsdom',
    include: ['test/**/*.test.ts'],
    // Server rendering (`@angular/platform-server`), the ahead-of-time compiler and the forced
    // garbage collection of the leak test and the primitive renderer's tests run in Node: the jsdom run covers them.
    exclude: environment
      ? [
          ...configDefaults.exclude,
          'test/ssr*.test.ts',
          'test/aot.test.ts',
          'test/context-menu-leak.test.ts',
          'test/primitive*.test.ts',
        ]
      : configDefaults.exclude,
    globals: true,
    setupFiles: ['test/setup.ts'],
    browser: getBrowserConfig(),
  },
})
