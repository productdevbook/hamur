import type { IslandComponent } from 'hamur/adapter'
import { allExamples } from '../../ui-examples/app/all-examples'

export const LIBRARIES = ['react', 'vue', 'svelte', 'solid', 'angular', 'html'] as const

/** The examples of `library`, by file name; the compare page's dialog takes the page's props, so it has no page alone. */
export const examplesOf = (library: string): Record<string, IslandComponent> => {
  const { CompareDialog: _compare, ...examples } = allExamples[library] ?? {}
  return examples
}
