import { createComponent, createUniqueId, useContext } from "solid-js"
import type { Component } from "solid-js"
import { dynamic, isServer } from "@solidjs/web"
import type { JSX } from "@solidjs/web"
import { DiagnosticError, ISLAND_ELEMENT, renderIsland, type IslandOn } from "hamur/adapter"
import { AppContext } from "./context.ts"
import { settledIsland } from "./island-html.ts"

const IslandElement = dynamic(() => ISLAND_ELEMENT, { static: true }) as Component<Record<string, unknown>>

export interface IslandProps<P extends Record<string, any>> {
  /** The default export of a file under `app/islands/`. */
  component: Component<P>
  props?: P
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

/** On an island page, `component` rendered as a root of its own inside `<hamur-island>`, hydrated on its own in the browser. */
export function Island<P extends Record<string, any>>(props: IslandProps<P>): JSX.Element {
  const state = useContext(AppContext)
  if (!state) throw new DiagnosticError("HAMUR_E4302", "Island must be rendered inside a Hamur app")
  const id = createUniqueId()
  // In the browser an Island only runs inside an island that hydrates: an element with no children keeps the inner element's server HTML.
  if (!isServer) return createComponent(IslandElement, {})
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
