import angular from '@analogjs/vite-plugin-angular'
import solid from '@solidjs/vite-plugin'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import react from '@vitejs/plugin-react'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const DIR = dirname(fileURLToPath(import.meta.url))
const pages = ['react-upstream', 'react-next', 'vue', 'svelte', 'angular', 'solid']
// Solid's page and package are Solid JSX; every other `.tsx` here is React's.
const SOLID = [/\/app\/solid\.tsx$/, /\/packages\/ui-solid\//]

/**
 * Production build of the benchmark pages (one HTML page per framework). Angular is compiled
 * ahead of time (`jit: false`), so no template compiler ships in the page.
 */
export default defineConfig({
  root: resolve(DIR, 'app'),
  base: './',
  plugins: [
    react({ exclude: SOLID }),
    solid({ include: SOLID }),
    svelte(),
    angular({ jit: false, tsconfig: resolve(DIR, 'tsconfig.json'), workspaceRoot: DIR }),
  ],
  resolve: {
    // The benchmark package does not depend on the upstream column's package; its source is the workspace's copy.
    alias: [
      {
        find: /^@base-ui\/react\/(.*)$/,
        replacement: `${resolve(DIR, '../../../tests/ui-upstream/react/src')}/$1`,
      },
    ],
  },
  define: {
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    // Defined by Angular's browser build, so server-only branches drop out.
    ngServerMode: 'false',
  },
  build: {
    outDir: resolve(DIR, 'dist'),
    emptyOutDir: true,
    minify: true,
    sourcemap: false,
    rollupOptions: {
      input: Object.fromEntries(pages.map((page) => [page, resolve(DIR, 'app', `${page}.html`)])),
    },
  },
})
