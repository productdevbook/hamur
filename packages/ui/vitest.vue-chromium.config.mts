import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compile } from '@tailwindcss/node'
import { playwright } from '@vitest/browser-playwright'
import vue from '@vitejs/plugin-vue'
import { defineProject, type Plugin } from 'vitest/config'

const TOKENS = join(import.meta.dirname, 'tokens')
const CSS = 'virtual:ui-chromium.css'

/**
 * `virtual:ui-chromium.css`: Tailwind CSS v4 over the theme (`tokens/`), built for every word of
 * the style modules the browser tests render, so the parts are laid out as in an app (as
 * vitest.react-chromium.config.mts).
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

// `bunx vitest run --project ui-vue-chromium` from the repository root, whose vitest.config.mts
// lists it beside ui-react-chromium: the Vue parts' tests that need a
// browser's layout (Unovis measures the plot), in Chromium. The rest of `test/vue` reads the file
// system and stays in jsdom (vitest.vue.config.mts).
export default defineProject({
  root: import.meta.dirname,
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  plugins: [vue(), tailwind(['styles/chart.ts'])],
  define: {
    'process.env.NODE_ENV': JSON.stringify('test'),
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
  },
  resolve: { dedupe: ['vue'] },
  optimizeDeps: { include: ['@unovis/ts', '@unovis/vue', 'vue'] },
  test: {
    name: 'ui-vue-chromium',
    include: ['test/vue/chart.test.ts'],
    setupFiles: ['test/vue/chromium-setup.ts'],
    browser: {
      enabled: true,
      provider: playwright({ contextOptions: { timezoneId: 'UTC' } }),
      headless: true,
      screenshotFailures: false,
      instances: [{ browser: 'chromium' }],
    },
  },
})
