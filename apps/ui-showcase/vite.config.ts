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
const SOLID_JSX = ['../ui-examples/app/islands/solid/**/*.tsx', '../../packages/ui-solid/src/**/*.tsx']

export default defineConfig({
  // The Angular plugin compiles only the files in tsconfig.json (the Angular examples).
  plugins: [
    tailwindcss(),
    react({ exclude: [/\/examples\/solid\//, /\/packages\/ui-solid\//] }),
    solid({ include: SOLID_JSX }),
    vue(),
    svelte(),
    angular({ jit: true, tsconfig: resolve(DIR, 'tsconfig.json'), workspaceRoot: DIR }),
  ],
  define: {
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
  },
  // In development the API runs in `wrangler dev` (port 8787 by default, `API_URL` to change it).
  server: {
    proxy: {
      '/api': { target: process.env.API_URL ?? 'http://127.0.0.1:8787', changeOrigin: false },
    },
  },
})
