/**
 * The examples of the libraries an app hosts as islands, by file name (`Dialog`), and every
 * example's source as written, by library and file name. A page picks an island from these maps at
 * run time: in the browser each entry is an island reference, never the example's code.
 */
import type { IslandComponent } from 'hamur/adapter'

const byName = <T>(files: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(files).map(([path, value]) => [path.replace(/^.*\/|\.\w+$/g, ''), value]))

export const islands = {
  vue: byName(import.meta.glob<IslandComponent<'vue'>>('#examples/islands/vue/*.vue', { eager: true, import: 'default' })),
  svelte: byName(
    import.meta.glob<IslandComponent<'svelte'>>('#examples/islands/svelte/*.svelte', { eager: true, import: 'default' }),
  ),
  solid: byName(
    import.meta.glob<IslandComponent<'solid'>>('#examples/islands/solid/*.tsx', { eager: true, import: 'default' }),
  ),
  angular: byName(
    import.meta.glob<IslandComponent<'angular'>>(['#examples/islands/angular/*.ts', '!#examples/islands/angular/_*.ts'], {
      eager: true,
      import: 'default',
    }),
  ),
}

export type IslandLibrary = keyof typeof islands

const sources = {
  react: byName(import.meta.glob<string>('#examples/islands/react/*.tsx', { query: '?raw', import: 'default' })),
  vue: byName(import.meta.glob<string>('#examples/islands/vue/*.vue', { query: '?raw', import: 'default' })),
  svelte: byName(import.meta.glob<string>('#examples/islands/svelte/*.svelte', { query: '?raw', import: 'default' })),
  solid: byName(import.meta.glob<string>('#examples/islands/solid/*.tsx', { query: '?raw', import: 'default' })),
  angular: byName(
    import.meta.glob<string>(['#examples/islands/angular/*.ts', '!#examples/islands/angular/_*.ts'], { query: '?raw', import: 'default' }),
  ),
}

export type ExampleLibrary = keyof typeof sources

/** Whether `library` has the example `file`. */
export const hasExample = (library: ExampleLibrary, file: string): boolean => file in sources[library]

/** The example `file` of `library` as written, with its play marks; `''` when it has none. */
export const readExample = async (library: ExampleLibrary, file: string): Promise<string> =>
  (await sources[library][file]?.()) ?? ''
