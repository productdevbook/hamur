/**
 * The examples of `../ui-examples`. React is the site's framework, so its examples are plain
 * components, loaded when a page renders one; the other libraries' are islands (`islands`).
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export { hasExample, islands, readExample, type IslandLibrary } from '../../../ui-examples/app/examples'
export { onPlay, setPlay, type Library, type PartProps } from '../../../ui-examples/app/play'

const react = import.meta.glob<{ default: ComponentType }>('../../../ui-examples/app/islands/react/*.tsx')
const loaded = new Map<string, LazyExoticComponent<ComponentType>>()

/** The React example `file`, rendered when its code has loaded; null when there is none. */
export function reactExample(file: string): LazyExoticComponent<ComponentType> | null {
  const load = react[`../../../ui-examples/app/islands/react/${file}.tsx`]
  if (!load) return null
  let component = loaded.get(file)
  if (!component) loaded.set(file, (component = lazy(load)))
  return component
}
