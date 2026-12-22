import { defineConfig } from 'hamur'

export default defineConfig(() => ({
  framework: 'react',
  islands: true,
  experimental: { islandLibraries: ['vue', 'svelte', 'solid', 'angular'] },
}))
