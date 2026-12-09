import solid from '@solidjs/vite-plugin'
import { defineProject } from 'vitest/config'

// `bunx vitest run --project ui-solid` from the repository root: the package-wide tests
// (`test/*.test.ts`) and the Solid parts' tests (`test/solid`), with the JSX of `solid/` and the
// emitted app files compiled by Solid's plugin, which also adds the `solid` and `browser`
// conditions in test mode, as in packages/ui-solid.
export default defineProject({
  root: import.meta.dirname,
  plugins: [solid({ include: ['**/*.tsx'] })],
  // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache.
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  define: { 'process.env.NODE_ENV': JSON.stringify('test') },
  resolve: {
    dedupe: ['solid-js', '@solidjs/web'],
    // The emitted registry files, laid out as in an app by test/app.ts, import `@/lib/utils` and
    // `@/components/ui/<name>`.
    alias: [{ find: /^@\//, replacement: `${import.meta.dirname}/dist/app/solid/src/` }],
  },
  test: {
    name: 'ui-solid',
    environment: 'jsdom',
    include: ['test/*.test.ts', 'test/solid/**/*.test.{ts,tsx}'],
  },
})
