import { createElement, use, useContext, useId, type ComponentType, type ReactNode } from "react"
import { DiagnosticError, ISLAND_ELEMENT, renderIsland, type IslandOn } from "hamur/adapter"
import { AppContextContext } from "./context.ts"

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
  fallback?: ReactNode
  /** Rendered on the server only and given to the island as its `children`, inside `<hamur-slot>`; never hydrated. */
  children?: ReactNode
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
}: IslandProps<P>): ReactNode {
  const app = useContext(AppContextContext)
  if (!app) throw new DiagnosticError("HAMUR_E4001", "Island must be rendered inside a Hamur app")
  const id = useId()
  // In the browser an Island only runs inside an island that hydrates: the server HTML stays and the inner element hydrates it as its own root.
  if (!isServer) return createElement(ISLAND_ELEMENT, { suppressHydrationWarning: true, dangerouslySetInnerHTML: KEPT })
  const island = renderIsland(
    app,
    id,
    component,
    (props ?? {}) as Record<string, unknown>,
    on,
    children === undefined ? undefined : { component: () => children },
    { persist, persistProps },
  )
  if (!island.html) return createElement(ISLAND_ELEMENT, island.attributes, fallback)
  return createElement(ISLAND_ELEMENT, { ...island.attributes, dangerouslySetInnerHTML: { __html: use(island.html) } })
}
