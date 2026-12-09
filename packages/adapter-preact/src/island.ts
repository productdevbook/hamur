import { h } from "preact"
import type { ComponentChild, ComponentType } from "preact"
import { useContext, useId } from "preact/hooks"
import { DiagnosticError, ISLAND_ELEMENT, renderIsland, type IslandOn } from "hamur/adapter"
import { AppContextContext } from "./context.ts"
import { settledIsland } from "./island-html.ts"

const isServer = typeof window === "undefined"
const KEPT = { __html: "" }

export interface IslandProps<P extends object> {
  /** The default export of a file under `app/islands/`. */
  component: ComponentType<P>
  props?: P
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

/** On an island page, `component` rendered as a root of its own inside `<hamur-island>`, hydrated on its own in the browser. */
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
  if (!app) throw new DiagnosticError("HAMUR_E4401", "Island must be rendered inside a Hamur app")
  const id = useId()
  // In the browser an Island only runs inside an island that hydrates, where Preact keeps the inner element's server HTML.
  if (!isServer) return h(ISLAND_ELEMENT, { dangerouslySetInnerHTML: KEPT })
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
