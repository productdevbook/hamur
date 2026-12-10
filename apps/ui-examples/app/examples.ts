/**
 * Every example by library and file name (`Dialog`), loaded when a page renders it, and its source
 * as written. In an app whose framework is the example's library the module is the component; in
 * any other app it is an island, and in the browser an island reference, never the example's code.
 */
import type { IslandComponent } from 'hamur/adapter'
import type { ComponentType } from 'react'

type Module<T> = { default: T }

const byName = <T>(files: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(files).map(([path, value]) => [path.replace(/^.*\/|\.\w+$/g, ''), value]))

export const examples = {
  react: byName(import.meta.glob<Module<ComponentType | IslandComponent<'react'>>>('#examples/islands/react/*.tsx')),
  vue: byName(import.meta.glob<Module<IslandComponent<'vue'>>>('#examples/islands/vue/*.vue')),
  svelte: byName(import.meta.glob<Module<IslandComponent<'svelte'>>>('#examples/islands/svelte/*.svelte')),
  solid: byName(import.meta.glob<Module<IslandComponent<'solid'>>>('#examples/islands/solid/*.tsx')),
  angular: byName(
    import.meta.glob<Module<IslandComponent<'angular'>>>(['#examples/islands/angular/*.ts', '!#examples/islands/angular/_*.ts']),
  ),
}

export type ExampleLibrary = keyof typeof examples

const sources = {
  react: byName(import.meta.glob<string>('#examples/islands/react/*.tsx', { query: '?raw', import: 'default' })),
  vue: byName(import.meta.glob<string>('#examples/islands/vue/*.vue', { query: '?raw', import: 'default' })),
  svelte: byName(import.meta.glob<string>('#examples/islands/svelte/*.svelte', { query: '?raw', import: 'default' })),
  solid: byName(import.meta.glob<string>('#examples/islands/solid/*.tsx', { query: '?raw', import: 'default' })),
  angular: byName(
    import.meta.glob<string>(['#examples/islands/angular/*.ts', '!#examples/islands/angular/_*.ts'], {
      query: '?raw',
      import: 'default',
    }),
  ),
}

/** Whether `library` has the example `file`. */
export const hasExample = (library: ExampleLibrary, file: string): boolean => file in examples[library]

/** The example `file` of `library` as written, with its play marks; `''` when it has none. */
export const readExample = async (library: ExampleLibrary, file: string): Promise<string> =>
  (await sources[library][file]?.()) ?? ''
