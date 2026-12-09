import { configDefaults, defineProject } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { playwright } from '@vitest/browser-playwright'
import { browserCommands } from '../../tests/ui/browser-commands.mts'
import { svelteClientOptions, svelteServerGraph } from './test/ssr/serverGraph.mts'

const environment = process.env.VITEST_ENV
const supportedBrowsers = ['chromium', 'webkit', 'firefox'] as const

type Browser = (typeof supportedBrowsers)[number]

// Mirrors the browser setup in the repo's scripts/ui/vitest.shared.mts.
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
  // The server copy of the package (`?bnssr`) is what the hydration tests render with `svelte/server`.
  plugins: [svelte(svelteClientOptions), ...svelteServerGraph()],
  // `esm-env` reads DEV from the `development` condition or `process.env.NODE_ENV`; a browser has neither.
  resolve: { conditions: ['browser', 'development'] },
  // Pre-bundled, `svelte/server` would carry its own copy of the server runtime, and the server
  // copy of the components (`?bnssr`) imports the one from source: two render contexts.
  optimizeDeps: { exclude: ['svelte/server'] },
  test: {
    name: 'svelte',
    environment: 'jsdom',
    include: ['test/**/*.test.ts'],
    // The primitive renderer's tests render on the server with Node's module loader.
    exclude: [...configDefaults.exclude, ...(environment ? ['test/primitive*.test.ts'] : [])],
    globals: true,
    setupFiles: ['test/setup.ts'],
    browser: getBrowserConfig(),
    // One jsdom per worker instead of one per test file: about half the CPU of a jsdom run.
    pool: getBrowserConfig() ? undefined : 'vmThreads',
  },
})
