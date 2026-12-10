/**
 * The React examples as islands, by file name, for an app whose framework is not React. A React
 * app renders them as its own components instead.
 */
import type { IslandComponent } from 'hamur/adapter'

export const reactIslands = Object.fromEntries(
  Object.entries(
    import.meta.glob<IslandComponent<'react'>>('#examples/islands/react/*.tsx', { eager: true, import: 'default' }),
  ).map(([path, island]) => [path.replace(/^.*\/|\.\w+$/g, ''), island]),
)
