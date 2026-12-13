import { h } from "preact"
import type { ComponentChild, ComponentType } from "preact"
import { useContext, useEffect, useId } from "preact/hooks"
import {
  connectIslands,
  DiagnosticError,
  ISLAND_ELEMENT,
  islandAttributes,
  islandReferenceKey,
  isIslandReference,
  renderIsland,
  type IslandComponent,
  type IslandOn,
} from "hamur/adapter"
import { HAMUR_E4401 } from "hamur/diagnostics/adapter-preact/HAMUR_E4401"
import { AppContextContext } from "./context.ts"
import { settledIsland } from "./island-html.ts"

const isServer = typeof window === "undefined"
const KEPT = { __html: "" }

export interface IslandProps<P extends object> {
  /** The default export of a file under `app/islands/`, or an island of another library (`#app/islands/<library>/<name>`). */
  component: ComponentType<P> | IslandComponent
  props?: P | Record<string, unknown>
  /** The island directive: when the island hydrates, `"only"` to mount it in the browser alone, or a directive a module adds; default `"load"`. */
  on?: IslandOn
  /** The island's id across swaps; a swap to a page with the same id keeps its element and state. */
  persist?: string
  /** With `persist`, a swap keeps the island's old props. */
  persistProps?: boolean
  /** What the server renders in place of the island under `on="only"`. */
  fallback?: ComponentChild
  /** Rendered on the server only and given to the island as its `children`, inside `<hamur-slot>`; never hydrated. */
  children?: ComponentChild
}

/**
 * `component` rendered as a root of its own inside `<hamur-island>`, hydrated on its own in the browser: on an island page, or an
 * island of another library on any page, whose element the page's hydration keeps.
 */
export function Island<P extends object>({
  component,
  props,
  on,
  fallback,
  children,
  persist,
  persistProps,
}: IslandProps<P>): ComponentChild {
  const app = useContext(AppContextContext)
  if (!app) throw new DiagnosticError(HAMUR_E4401, { name: "Island" })
  const id = useId()
  const foreign = isIslandReference(component)
  useEffect(() => {
    if (foreign) connectIslands(app)
  }, [app, foreign])
  // In the browser Preact keeps the server HTML: a foreign island's element hydrates as its own root, and an Island inside an island is the inner one's.
  if (!isServer) {
    if (!foreign) return h(ISLAND_ELEMENT, { dangerouslySetInnerHTML: KEPT })
    const {
      component: specifier,
      on: directive,
      ...attributes
    } = islandAttributes(component, (props ?? {}) as Record<string, unknown>, on, { persist, persistProps })
    return h(ISLAND_ELEMENT, {
      key: islandReferenceKey(component),
      ...attributes,
      // Preact takes an `on` prop for an event listener; the runtime starts the element once it has `component`, so that comes last.
      ref: (el: Element | null) => {
        if (el?.getAttribute("on") !== directive) el?.setAttribute("on", directive)
        if (el?.getAttribute("component") !== specifier) el?.setAttribute("component", specifier)
      },
      dangerouslySetInnerHTML: KEPT,
    })
  }
  const island = renderIsland(
    app,
    id,
    component,
    (props ?? {}) as Record<string, unknown>,
    on,
    children === undefined ? undefined : { component: () => children },
    { persist, persistProps },
  )
  if (!island.html) return h(ISLAND_ELEMENT, island.attributes, fallback)
  return h(ISLAND_ELEMENT, {
    ...island.attributes,
    dangerouslySetInnerHTML: { __html: settledIsland(island.html) ?? "" },
  })
}
