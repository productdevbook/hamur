import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { configDefaults, defineProject } from 'vitest/config'
import solid from '@solidjs/vite-plugin'
import { playwright } from '@vitest/browser-playwright'
import { browserCommands } from '../../tests/ui/browser-commands.mts'

const environment = process.env.VITEST_ENV
// `SOLID_PROD=1` runs `test/prod` against the production builds of Solid, whose owners have mangled private fields.
const prod = process.env.SOLID_PROD === '1'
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

const packageDir = (name: string) =>
  realpathSync(resolve(import.meta.dirname, 'node_modules', name))
const prodAlias = () => {
  const solidDir = packageDir('solid-js')
  return [
    { find: /^solid-js$/, replacement: `${solidDir}/dist/solid.js` },
    { find: /^@solidjs\/web$/, replacement: `${packageDir('@solidjs/web')}/dist/web.js` },
    {
      find: /^@solidjs\/signals$/,
      replacement: `${realpathSync(resolve(solidDir, '../@solidjs/signals'))}/dist/prod/index.js`,
    },
  ]
}

export default defineProject({
  resolve: prod ? { alias: prodAlias() } : undefined,
  // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache, so parallel runs cannot share one.
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  // Solid's plugin compiles only this package's JSX; every other project keeps its own JSX handling.
  // In test mode the plugin adds the `solid`, `development` and `browser` conditions itself.
  plugins: [
    solid({ include: ['**/*.tsx', '**/*.jsx'], exclude: ['**/test/fixtures/hydrate/**'] }),
    // The hydration fixtures need client code that can adopt server markup; in test mode the plugin
    // compiles every module as non-hydratable unless told otherwise.
    solid({
      include: ['**/test/fixtures/hydrate/**'],
      solid: { hydratable: true },
    }),
  ],
  test: {
    name: 'solid',
    environment: 'jsdom',
    include: prod ? ['test/prod/**/*.test.{ts,tsx}'] : ['test/**/*.test.{ts,tsx}'],
    // `*.node.test.*` drive Vite and the file system; `*.jsdom.test.*` hydrate server markup in jsdom.
    // Neither runs in a real browser.
    // `test/neutral/` is the `neutral-solid` project (`vitest.neutral.config.mts`): neutral JSX.
    // So is `test/ssr/`, which needs that project's hydratable client copy and its server copy.
    exclude: environment
      ? [
          ...configDefaults.exclude,
          'test/prod/**',
          'test/neutral/**',
          'test/ssr/**',
          '**/*.node.test.*',
          '**/*.jsdom.test.*',
        ]
      : [
          ...configDefaults.exclude,
          ...(prod ? [] : ['test/prod/**']),
          'test/neutral/**',
          'test/ssr/**',
        ],
    globals: true,
    setupFiles: prod ? [] : ['./test/setup.ts'],
    server: prod ? { deps: { inline: [/solid-js/, /@solidjs/] } } : undefined,
    browser: getBrowserConfig(),
  },
})
