/**
 * Every example of every library as an island, by library and file name, imported with this
 * module: an html page renders as one synchronous call, so it cannot wait for `examples`' loaders.
 */
import type { IslandComponent } from 'hamur/adapter'

const byName = <T>(files: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(files).map(([path, value]) => [path.replace(/^.*\/|\.\w+$/g, ''), value]))

export const allExamples: Record<string, Record<string, IslandComponent>> = {
  react: byName(import.meta.glob<IslandComponent<'react'>>('#examples/islands/react/*.tsx', { eager: true, import: 'default' })),
  vue: byName(import.meta.glob<IslandComponent<'vue'>>('#examples/islands/vue/*.vue', { eager: true, import: 'default' })),
  svelte: byName(
    import.meta.glob<IslandComponent<'svelte'>>(['#examples/islands/svelte/*.svelte', '!#examples/islands/svelte/_*.svelte'], { eager: true, import: 'default' }),
  ),
  solid: byName(import.meta.glob<IslandComponent<'solid'>>('#examples/islands/solid/*.tsx', { eager: true, import: 'default' })),
  angular: byName(
    import.meta.glob<IslandComponent<'angular'>>(['#examples/islands/angular/*.ts', '!#examples/islands/angular/_*.ts'], {
      eager: true,
      import: 'default',
    }),
  ),
  html: byName(import.meta.glob<IslandComponent<'html'>>('#examples/islands/html/*.ts', { eager: true, import: 'default' })),
}
