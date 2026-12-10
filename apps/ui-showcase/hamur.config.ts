import { defineConfig } from 'hamur'

/**
 * The examples of `../ui-examples` on their own, one page, each library as islands. It is not
 * deployed: the site (`../ui`) serves the examples and the API.
 */
export default defineConfig({
  framework: 'html',
  preset: 'cloudflare',
  extends: ['../ui-examples'],
  experimental: { islands: true, islandLibraries: ['react', 'vue', 'svelte', 'solid', 'angular'] },
})
