/** The example files: each is imported once to mount and once with `?raw` to show. */
import type { FrameworkInfo } from './site'

const modules = {
  react: import.meta.glob('../../ui-examples/app/islands/react/*.tsx'),
  vue: import.meta.glob('../../ui-examples/app/islands/vue/*.vue'),
  svelte: import.meta.glob('../../ui-examples/app/islands/svelte/*.svelte'),
  angular: import.meta.glob('../../ui-examples/app/islands/angular/*.ts'),
  solid: import.meta.glob('../../ui-examples/app/islands/solid/*.tsx'),
  // The web examples are HTML documents with their module script (decision 192, BN-658 shows them).
  web: import.meta.glob('./examples/web/*.html', { query: '?raw', import: 'default' }),
}
const sources = {
  react: import.meta.glob('../../ui-examples/app/islands/react/*.tsx', { query: '?raw', import: 'default' }),
  vue: import.meta.glob('../../ui-examples/app/islands/vue/*.vue', { query: '?raw', import: 'default' }),
  svelte: import.meta.glob('../../ui-examples/app/islands/svelte/*.svelte', { query: '?raw', import: 'default' }),
  angular: import.meta.glob('../../ui-examples/app/islands/angular/*.ts', { query: '?raw', import: 'default' }),
  solid: import.meta.glob('../../ui-examples/app/islands/solid/*.tsx', { query: '?raw', import: 'default' }),
  web: import.meta.glob('./examples/web/*.html', { query: '?raw', import: 'default' }),
}

/** What the example files need to know of a framework: the folder and the extension (the docs site adds Web). */
export interface ExampleFramework {
  id: keyof typeof modules
  ext: string
}

/** `CompareDialog` -> `./examples/vue/CompareDialog.vue` */
export const examplePath = (framework: ExampleFramework, file: string) =>
  `./examples/${framework.id}/${file}.${framework.ext}`

/** The component an example exports: `default`, or the `Example` class for Angular. */
export async function loadExample(framework: FrameworkInfo, file: string) {
  const load = (modules[framework.id] as Record<string, () => Promise<any>>)[
    examplePath(framework, file)
  ]
  // Angular examples are compiled just in time: the compiler must load before their decorators run.
  if (framework.id === 'angular') await import('@angular/compiler')
  const mod = await load()
  return framework.id === 'angular' ? mod.Example : mod.default
}

/** Whether an example file exists for a framework. */
export const hasExample = (framework: ExampleFramework, file: string) =>
  examplePath(framework, file) in modules[framework.id]

/**
 * The file without the docs playground's marks (`play('Root')`, `src/examples/play.ts`), as the
 * page shows and copies it.
 */
export { withoutPlay } from './examples/play-source'

export const readExample = (framework: ExampleFramework, file: string) =>
  (sources[framework.id] as Record<string, () => Promise<string>>)[examplePath(framework, file)]()
