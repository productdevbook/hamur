/**
 * The Web entry of the framework switch: `@hamur/ui-web`, custom elements in plain HTML. It is not
 * one of the five libraries, so it lives here: it shows on a component's page only when the layer
 * has an html island for it (`islands/html/<File>.ts`). The island renders its markup on the
 * server and loads the custom elements and runs its script when it hydrates.
 */
import { Island } from '@hamur/adapter-react'
import type { IslandComponent } from 'hamur/adapter'
import { createElement, lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { webExamples, webSources } from '../../../ui-examples/app/web-examples'
import { tried } from './later'
import { webFramework, type DocsFramework, type WebInfo } from './web-info'

export { webFramework, type DocsFramework, type WebInfo }

export const isWeb = (fw: { id: string }): fw is WebInfo => fw.id === 'web'

/** Whether a component's page has a web example (its wave landed). */
export const hasWebExample = (file: string | null | undefined) => !!file && file in webExamples

/** A web example's source: its markup and the script that sets it up. */
export const readWebExample = async (file: string): Promise<string> =>
  (await webSources[file]?.()) ?? ''

const loaded = new Map<string, LazyExoticComponent<ComponentType>>()

/**
 * The web example `file` as a component of the page, rendered when its module has loaded; null
 * when there is none. The server writes its markup and a hidden island hydrates when it shows.
 */
export function webExampleOf(file: string): LazyExoticComponent<ComponentType> | null {
  const load = webExamples[file]
  if (!load) return null
  let component = loaded.get(file)
  if (!component) {
    const read = async () => {
      const island = (await load()) as IslandComponent
      return { default: () => createElement(Island, { component: island, on: 'visible' }) }
    }
    component = lazy(() => tried(read, () => loaded.delete(file)))
    loaded.set(file, component)
  }
  return component
}
