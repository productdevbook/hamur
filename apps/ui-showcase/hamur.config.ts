import { defineConfig } from 'hamur'
import uiExamples from '../ui-examples/hamur.config.ts'

/**
 * The examples of `../ui-examples` on their own, one page, each library as islands. It is not
 * deployed: the site (`../ui`) serves the examples and the API.
 */
export default defineConfig(() => ({
  framework: 'html',
  preset: 'cloudflare',
  use: [uiExamples()],
  islands: true,
  experimental: { islandLibraries: ['react', 'vue', 'svelte', 'solid', 'angular'] },
}))
