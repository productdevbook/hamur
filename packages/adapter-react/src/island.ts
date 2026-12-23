import { createElement, use, useContext, useEffect, useId, type ComponentType, type ReactNode } from "react"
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
  wholeApp,
} from "hamur/adapter"
import { AppContextContext } from "./contexts.ts"
import { HAMUR_E4001 } from "./diagnostics/HAMUR_E4001.ts"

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
  fallback?: ReactNode
  /** Rendered on the server only and given to the island as its `children`, inside `<hamur-slot>`; never hydrated. */
  children?: ReactNode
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
}: IslandProps<P>): ReactNode {
  const app = wholeApp(useContext(AppContextContext))
  if (!app) throw new DiagnosticError(HAMUR_E4001, { name: "Island" })
  const id = useId()
  const foreign = isIslandReference(component)
  useEffect(() => {
    if (foreign) connectIslands(app)
  }, [app, foreign])
  // In the browser the server HTML stays: a foreign island's element hydrates as its own root, and an Island inside an island is the inner one's.
  if (!isServer)
    return createElement(ISLAND_ELEMENT, {
      ...(foreign
        ? {
            key: islandReferenceKey(component),
            ...islandAttributes(component, (props ?? {}) as Record<string, unknown>, on, { persist, persistProps }),
          }
        : {}),
      suppressHydrationWarning: true,
      dangerouslySetInnerHTML: KEPT,
    })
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
