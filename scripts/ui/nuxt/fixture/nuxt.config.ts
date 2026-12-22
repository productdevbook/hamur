import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pages = fileURLToPath(new URL('./app/pages/vue', import.meta.url))

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: [...(process.env.HAMUR_NUXT_BEFORE ?? '').split(',').filter(Boolean), '@hamur/ui-nuxt'],
  ssr: process.env.HAMUR_NUXT_SSR !== 'false',
  css: ['~/examples/examples.css'],
  alias: { '#examples': fileURLToPath(new URL('./app/examples', import.meta.url)) },
  nitro: {
    prerender: {
      // An example's own links (Breadcrumb's) lead to pages this app does not have.
      crawlLinks: false,
      routes: [
        '/',
        ...(existsSync(pages) ? readdirSync(pages) : []).map(
          (file) => `/vue/${file.replace(/\.vue$/, '')}`,
        ),
      ],
    },
  },
})
