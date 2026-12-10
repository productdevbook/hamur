/**
 * The html examples (`@hamur/ui-web` custom elements) by file name (`Dialog`): each as an island,
 * loaded when a page renders it, and its source as written.
 */
import type { IslandComponent } from 'hamur/adapter'

const byName = <T>(files: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(files).map(([path, value]) => [path.replace(/^.*\/|\.\w+$/g, ''), value]))

export const webExamples = byName(import.meta.glob<IslandComponent<'html'>>('#examples/islands/html/*.ts', { import: 'default' }))

export const webSources = byName(import.meta.glob<string>('#examples/islands/html/*.ts', { query: '?raw', import: 'default' }))
