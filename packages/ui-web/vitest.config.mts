import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { configDefaults, defineProject } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'

const supportedBrowsers = ['chromium', 'webkit', 'firefox'] as const
type Browser = (typeof supportedBrowsers)[number]
// Custom elements and their upgrades are the browser's: the tests run in Chromium unless
// `VITEST_ENV` names another browser.
const browser: Browser = (supportedBrowsers as readonly string[]).includes(
  process.env.VITEST_ENV ?? '',
)
  ? (process.env.VITEST_ENV as Browser)
  : 'chromium'

// The web column of the server HTML parity (`test/ssr-html.test.ts`) reads its input and writes its
// output through the node side.
const ssrHtmlCommands = {
  ssrHtmlInput: () => readFileSync(process.env.SSR_HTML_IN!, 'utf8'),
  ssrHtmlOutput: (_context: unknown, suffix: string, text: string) =>
    writeFileSync(`${process.env.SSR_HTML_OUT}${suffix}`, text),
}

// `renderFragment` runs where there is no DOM: Bun renders the fragment (`test/server-fragment/render.ts`).
const serverCommands = {
  renderFragment: (_context: unknown, html: string, entries: string[]) => {
    const script = fileURLToPath(new URL('./test/server-fragment/render.ts', import.meta.url))
    const run = spawnSync('bun', [script], {
      input: JSON.stringify({ html, entries }),
      encoding: 'utf8',
    })
    if (run.status !== 0) throw new Error(run.stderr)
    return run.stdout
  },
}

export default defineProject({
  // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache, so parallel runs cannot share one.
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  test: {
    name: 'web',
    include: ['test/**/*.test.ts'],
    // `test/neutral/` is the `neutral-web` project (`vitest.neutral.config.mts`): neutral JSX.
    // `test/ssr-html.test.ts` is the web column of the server HTML parity: it runs only when
    // `scripts/ui/ssr-html/ssr-html.ts` gives it an input.
    exclude: [
      ...configDefaults.exclude,
      'test/neutral/**',
      ...(process.env.SSR_HTML_IN ? [] : ['test/ssr-html.test.ts']),
    ],
    globals: true,
    browser: {
      enabled: true,
      provider: playwright({ contextOptions: { timezoneId: 'UTC' } }),
      screenshotFailures: false,
      headless: true,
      instances: [{ browser }],
      commands: { ...ssrHtmlCommands, ...serverCommands },
    },
  },
})
