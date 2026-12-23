/**
 * The examples of `../ui-examples`, loaded with the docs page they belong to (`virtual:docs/examples`,
 * made by `docs-vite.ts`). React is the site's framework, so its examples are plain components; the
 * other libraries' are islands.
 */
/// <reference path="./ui-virtual.d.ts" />
import { Island } from '@hamur/adapter-react'
import { createElement, lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { registries, sources } from 'virtual:docs/examples'
import type { IslandComponent } from 'hamur/adapter'
import { tried } from './later'

export { onPlay, setPlay, type Library, type PartProps } from '../../../ui-examples/app/play'

export type ExampleLibrary = 'react' | 'vue' | 'svelte' | 'solid' | 'angular'

/** The URL of the stylesheet of docs page `page`'s examples; null for a page with none. */
export const stylesheetOf = async (page: string) => (await sources[page]?.())?.styles ?? null

/** The same URL, from the module that also has the page's examples: for a page that shows them. */
export const exampleStyles = async (page: string) => (await registries[page]?.())?.styles ?? null

const loaded = new Map<string, LazyExoticComponent<ComponentType>>()

/**
 * The example `file` of `library` on docs page `page`, as a component rendered when its module has
 * loaded; it renders nothing when the library has none. A hidden island hydrates when it shows
 * (`on="visible"`).
 */
export function exampleOf(
  page: string,
  library: ExampleLibrary,
  file: string,
): LazyExoticComponent<ComponentType> {
  const key = `${page}/${library}/${file}`
  let component = loaded.get(key)
  if (!component) {
    const read = async (): Promise<{ default: ComponentType }> => {
      const load = (await registries[page]?.())?.examples[library]?.[file]
      if (!load) return { default: () => null }
      const example = await load()
      if (library === 'react') return { default: example as ComponentType }
      return {
        default: () =>
          createElement(Island, { component: example as IslandComponent, on: 'visible' }),
      }
    }
    component = lazy(() => tried(read, () => loaded.delete(key)))
    loaded.set(key, component)
  }
  return component
}

/** The example `file` of `library` as written, with its play marks; `''` when it has none. */
export const readExample = async (
  page: string,
  library: ExampleLibrary,
  file: string,
): Promise<string> => (await sources[page]?.())?.default[library]?.[file] ?? ''
