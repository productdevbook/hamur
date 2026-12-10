import angular from '@analogjs/vite-plugin-angular'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import solid from '@solidjs/vite-plugin'
import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const DIR = dirname(fileURLToPath(import.meta.url))
// Solid's JSX: the Solid examples and the Solid package's sources (its `solid` export condition).
const SOLID_JSX = [
  '../../../apps/ui-showcase/src/examples/solid/**/*.tsx',
  '../../../packages/ui-solid/src/**/*.tsx',
]

/**
 * The showcase examples (`apps/ui-showcase/src/examples`) with the showcase's plugins, for the
 * server rendering check. The site itself is not part of it.
 */
export default defineConfig({
  root: DIR,
  // The Angular plugin compiles only the files in tsconfig.json (the Angular examples).
  plugins: [
    tailwindcss(),
    react({ exclude: [/\/examples\/solid\//, /\/packages\/ui-solid\//] }),
    // `ssr`: server code for `ssrLoadModule`, hydratable code for the browser. No HMR here, so no
    // refresh transform and no performance tracks script in the page.
    solid({ include: SOLID_JSX, ssr: true, refresh: false, performanceTracks: false }),
    vue(),
    svelte(),
    angular({ jit: true, tsconfig: resolve(DIR, 'tsconfig.json'), workspaceRoot: DIR }),
  ],
  define: {
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
  },
  // The workspace packages are TypeScript sources: Vite compiles them instead of Node loading them.
  ssr: { noExternal: [/^@(base-ui|hamur)\//] },
  // Every dependency the examples import is known up front, so no page reloads to optimize one.
  optimizeDeps: {
    entries: [
      resolve(DIR, 'client.ts'),
      resolve(DIR, '../../../apps/ui-showcase/src/examples/**/*.{tsx,vue,svelte,ts}'),
    ],
  },
})
