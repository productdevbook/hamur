import { defineProject } from 'vitest/config'

// `bunx vitest run --project ui-react` from the repository root: the package-wide tests
// (`test/*.test.ts`) and the React parts' tests (`test/react`).
export default defineProject({
  root: import.meta.dirname,
  // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache.
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  define: { 'process.env.NODE_ENV': JSON.stringify('test') },
  resolve: {
    dedupe: ['react', 'react-dom'],
    // The emitted registry files, laid out as in an app by test/app.ts, import `@/lib/utils` and
    // `@/components/ui/<name>`.
    alias: [{ find: /^@\//, replacement: `${import.meta.dirname}/dist/app/react/src/` }],
  },
  test: {
    name: 'ui-react',
    environment: 'jsdom',
    include: ['test/*.test.ts', 'test/react/**/*.test.{ts,tsx}'],
    // `@unovis/react` imports `@unovis/ts` folders by path, which Node's ESM loader refuses;
    // Vite resolves them once the packages are inlined.
    server: { deps: { inline: [/@unovis\//] } },
  },
})
