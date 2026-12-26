import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compile } from '@tailwindcss/node'
import { playwright } from '@vitest/browser-playwright'
import { defineProject, type Plugin } from 'vitest/config'

const TOKENS = join(import.meta.dirname, 'tokens')
const CSS = 'virtual:ui-chromium.css'

/**
 * `virtual:ui-chromium.css`: Tailwind CSS v4 over the theme (`tokens/`), built for every word of
 * the style modules the browser tests render, so the parts are laid out as in an app.
 */
function tailwind(styles: string[]): Plugin {
  return {
    name: 'ui-chromium-tailwind',
    resolveId: (id) => (id === CSS ? `\0${CSS}` : undefined),
    async load(id) {
      if (id !== `\0${CSS}`) return undefined
      const stylesheet = [
        `@import 'tailwindcss';`,
        `@import '${join(TOKENS, 'base.css')}';`,
        `@import '${join(TOKENS, 'themes/neutral.css')}';`,
      ].join('\n')
      const compiler = await compile(stylesheet, { base: TOKENS, onDependency: () => {} })
      const candidates = styles.flatMap((path) =>
        readFileSync(join(import.meta.dirname, path), 'utf8').split(/[\s'"`]+/),
      )
      return compiler.build(candidates)
    },
  }
}

// `bunx vitest run --project ui-react-chromium` from the repository root, or
// `bunx vitest run --config packages/ui/vitest.react-chromium.config.mts`: the React parts' tests
// that need a browser's layout (Unovis measures the plot), in Chromium. The rest of `test/react`
// reads the file system and stays in jsdom (vitest.react.config.mts).
export default defineProject({
  root: import.meta.dirname,
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  plugins: [
    tailwind(readdirSync(join(import.meta.dirname, 'styles')).map((file) => 'styles/' + file)),
  ],
  define: { 'process.env.NODE_ENV': JSON.stringify('test') },
  resolve: { dedupe: ['react', 'react-dom'] },
  optimizeDeps: { include: ['@unovis/ts', '@unovis/react', 'react', 'react-dom/client'] },
  test: {
    name: 'ui-react-chromium',
    include: ['test/react/chart.test.tsx', 'test/chromium/*.test.tsx'],
    setupFiles: ['test/react/chromium-setup.ts'],
    browser: {
      enabled: true,
      provider: playwright({ contextOptions: { timezoneId: 'UTC' } }),
      headless: true,
      screenshotFailures: false,
      instances: [{ browser: 'chromium' }],
    },
  },
})
