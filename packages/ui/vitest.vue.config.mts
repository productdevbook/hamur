import vue from '@vitejs/plugin-vue'
import { defineProject } from 'vitest/config'

// `bunx vitest run --project ui-vue` from the repository root: the package-wide tests
// (`test/*.test.ts`) and the Vue parts' tests (`test/vue`), with the single-file components of
// `vue/` compiled by `@vitejs/plugin-vue`.
export default defineProject({
  root: import.meta.dirname,
  plugins: [vue()],
  // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache.
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  define: {
    'process.env.NODE_ENV': JSON.stringify('test'),
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
  },
  resolve: {
    dedupe: ['vue'],
    // The emitted registry files, laid out as in an app by test/app.ts, import `@/lib/utils` and
    // `@/components/ui/<name>`.
    alias: [{ find: /^@\//, replacement: `${import.meta.dirname}/dist/app/vue/src/` }],
  },
  test: {
    name: 'ui-vue',
    environment: 'jsdom',
    include: ['test/*.test.ts', 'test/vue/**/*.test.ts'],
  },
})
