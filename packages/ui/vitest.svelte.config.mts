import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineProject } from 'vitest/config'

// `bunx vitest run --project ui-svelte` from the repository root: the package-wide tests
// (`test/*.test.ts`) and the Svelte parts' tests (`test/svelte`), with the components of `svelte/`
// and the test fixtures compiled by `@sveltejs/vite-plugin-svelte`.
export default defineProject({
  root: import.meta.dirname,
  plugins: [svelte()],
  // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache.
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  define: { 'process.env.NODE_ENV': JSON.stringify('test') },
  resolve: {
    // Svelte's client runtime (`mount`), and `esm-env`'s DEV for the package's dev warnings.
    conditions: ['browser', 'development'],
    // The emitted registry files, laid out as in an app by test/app.ts, import `@/lib/utils` and
    // `@/components/ui/<name>`.
    alias: [{ find: /^@\//, replacement: `${import.meta.dirname}/dist/app/svelte/src/` }],
  },
  test: {
    name: 'ui-svelte',
    environment: 'jsdom',
    include: ['test/*.test.ts', 'test/svelte/**/*.test.ts'],
  },
})
