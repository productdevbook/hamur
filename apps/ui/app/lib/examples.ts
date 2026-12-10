/**
 * The examples of `../ui-examples`, each loaded when a page renders it. React is the site's
 * framework, so its examples are plain components; the other libraries' are islands.
 */
import { Island } from '@hamur/adapter-react'
import { createElement, lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { examples, type ExampleLibrary } from '../../../ui-examples/app/examples'
import type { IslandComponent } from 'hamur/adapter'

export { hasExample, readExample } from '../../../ui-examples/app/examples'
export { onPlay, setPlay, type Library, type PartProps } from '../../../ui-examples/app/play'

const loaded = new Map<string, LazyExoticComponent<ComponentType>>()

/**
 * The example `file` of `library` as a component of the page, rendered when its module has loaded;
 * null when the library has none. A hidden island hydrates when it shows (`on="visible"`).
 */
export function exampleOf(library: ExampleLibrary, file: string): LazyExoticComponent<ComponentType> | null {
  const load = examples[library][file]
  if (!load) return null
  const key = `${library}/${file}`
  let component = loaded.get(key)
  if (!component) {
    component =
      library === 'react'
        ? lazy(async () => ({ default: (await load()) as ComponentType }))
        : lazy(async () => {
            const island = (await load()) as IslandComponent
            return { default: () => createElement(Island, { component: island, on: 'visible' }) }
          })
    loaded.set(key, component)
  }
  return component
}
