import type { IslandComponent } from 'hamur/adapter'
import { islands } from '../../ui-examples/app/examples.ts'
import { reactIslands } from '../../ui-examples/app/react-islands.ts'

export const LIBRARIES = ['react', 'vue', 'svelte', 'solid', 'angular'] as const

/** The examples of `library`, by file name. */
export const examplesOf = (library: string): Record<string, IslandComponent> =>
  library === 'react' ? reactIslands : ((islands as Record<string, Record<string, IslandComponent>>)[library] ?? {})
