import angular from '@analogjs/vite-plugin-angular'
import { defineProject } from 'vitest/config'
import { emittedAngularApp } from './test/angular/emitted-app.ts'

// `bunx vitest run --project ui-angular` from the repository root: the package-wide tests
// (`test/*.test.ts`) and the Angular parts' tests (`test/angular`), with the directives of
// `angular/` and `@hamur/ui-angular` compiled just in time, as packages/ui-angular runs its own.
export default defineProject({
  root: import.meta.dirname,
  // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache.
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  oxc: false,
  plugins: [
    // Writes `dist/app/angular` before the Angular plugin compiles it (test/angular/emitted-app.ts).
    emittedAngularApp(),
    angular({
      jit: true,
      tsconfig: `${import.meta.dirname}/tsconfig.angular.json`,
      workspaceRoot: import.meta.dirname,
      // The emitted items as an app holds them, written by emittedAngularApp.
      include: ['/dist/app/angular/src/**/*.ts'],
    }),
  ],
  define: { 'process.env.NODE_ENV': JSON.stringify('test') },
  resolve: {
    // The emitted registry files, laid out as in an app by test/angular/app.ts, import `@/lib/utils` and
    // `@/components/ui/<name>`.
    alias: [{ find: /^@\//, replacement: `${import.meta.dirname}/dist/app/angular/src/` }],
  },
  test: {
    name: 'ui-angular',
    environment: 'jsdom',
    include: ['test/*.test.ts', 'test/angular/**/*.test.ts'],
    setupFiles: ['test/angular/setup.ts'],
    // The Angular plugin defaults to the `vmThreads` pool, where `@tailwindcss/node`
    // (test/tokens.test.ts) cannot call `module.registerHooks`.
    pool: 'threads',
  },
})
