import type { IslandComponent } from 'hamur/adapter'
import { allExamples } from '@hamur/ui-examples/all-examples'

export const LIBRARIES = ['react', 'vue', 'svelte', 'solid', 'angular'] as const

/** The examples of `library`, by file name. */
export const examplesOf = (library: string): Record<string, IslandComponent> => allExamples[library] ?? {}
