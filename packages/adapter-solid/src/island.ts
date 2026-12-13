import { createComponent, createUniqueId, onSettled, useContext } from "solid-js"
import type { Component } from "solid-js"
import { dynamic, isServer } from "@solidjs/web"
import type { JSX } from "@solidjs/web"
import {
  connectIslands,
  DiagnosticError,
  ISLAND_ELEMENT,
  islandAttributes,
  isIslandReference,
  renderIsland,
  type IslandComponent,
  type IslandOn,
} from "hamur/adapter"
import { HAMUR_E4302 } from "hamur/diagnostics/adapter-solid/HAMUR_E4302"
import { AppContext } from "./context.ts"
import { settledIsland } from "./island-html.ts"

const IslandElement = dynamic(() => ISLAND_ELEMENT, { static: true }) as Component<Record<string, unknown>>

export interface IslandProps<P extends Record<string, any>> {
  /** The default export of a file under `app/islands/`, or an island of another library (`#app/islands/<library>/<name>`). */
  component: Component<P> | IslandComponent
  props?: P | Record<string, unknown>
  /** The island directive: when the island hydrates, `"only"` to mount it in the browser alone, or a directive a module adds; default `"load"`. */
  on?: IslandOn
  /** The island's id across swaps; a swap to a page with the same id keeps its element and state. */
  persist?: string
  /** With `persist`, a swap keeps the island's old props. */
  persistProps?: boolean
  /** What the server renders in place of the island under `on="only"`. */
  fallback?: JSX.Element
  /** Rendered on the server only and given to the island as its `children`, inside `<hamur-slot>`; never hydrated. */
  children?: JSX.Element
}

/**
 * `component` rendered as a root of its own inside `<hamur-island>`, hydrated on its own in the browser: on an island page, or an
 * island of another library on any page, whose element the page's hydration keeps.
 */
export function Island<P extends Record<string, any>>(props: IslandProps<P>): JSX.Element {
  const state = useContext(AppContext)
  if (!state) throw new DiagnosticError(HAMUR_E4302, { name: "Island" })
  const id = createUniqueId()
  // In the browser an element with no children keeps the server HTML: a foreign island's hydrates as its own root, and an Island inside an island is the inner one's.
  if (!isServer) {
    const component = props.component
    if (!isIslandReference(component)) return createComponent(IslandElement, {})
    onSettled(() => connectIslands(state().app))
    const persist = { persist: props.persist, persistProps: props.persistProps }
    return createComponent(IslandElement, {
      ...islandAttributes(component, {}, props.on, persist),
      get props() {
        return islandAttributes(component, (props.props ?? {}) as Record<string, unknown>, props.on, persist).props
      },
    })
  }
  const app = state().app
  // `children` is read only inside the slot's own root, so the page never renders it in place.
  const slot = "children" in props ? { component: () => props.children } : undefined
  const island = renderIsland(
    app,
    id,
    props.component,
    (props.props ?? {}) as Record<string, unknown>,
    props.on,
    slot,
    { persist: props.persist, persistProps: props.persistProps },
  )
  if (!island.html) {
    return createComponent(IslandElement, {
      ...island.attributes,
      get children() {
        return props.fallback
      },
    })
  }
  return createComponent(IslandElement, { innerHTML: settledIsland(island.html) ?? "", ...island.attributes })
}
