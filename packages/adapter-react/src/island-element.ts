import { createElement, type ComponentType, type ReactElement } from "react"
import type { AppContext } from "hamur/app"
import type { IslandContext, ResolvedRoute } from "hamur/adapter"
import { DiagnosticError, SLOT_ELEMENT, emptyServerHTML, islandHref, routeStateOf, setServerHTML } from "hamur/adapter"
import { EntryContext, OutletContext, SlotsContext } from "./contexts.ts"
import { HAMUR_E4002 } from "./diagnostics/HAMUR_E4002.ts"
import { rootElement, type Source } from "./root.ts"

const ISLAND_ENTRY = "island"
let keptSlot: { __html: string } | undefined

/**
 * The island's children, in the slot element `uid` names: the server writes their HTML, the browser keeps the nodes the
 * server wrote and writes the same HTML only into a slot element React creates anew, which holds none.
 */
function slotElement(uid: string, html: string): ReactElement {
  if (typeof window === "undefined")
    return createElement(SLOT_ELEMENT, { uid, dangerouslySetInnerHTML: { __html: html } })
  // React assigns `__html` to `innerHTML` on a new element, which Trusted Types refuses as a string; one object, as a new one would be written again.
  keptSlot ??= { __html: emptyServerHTML() as string }
  const fill = (node: Element | null) => {
    if (node && html && !node.hasChildNodes()) setServerHTML(node, html)
  }
  return createElement(SLOT_ELEMENT, {
    uid,
    suppressHydrationWarning: true,
    dangerouslySetInnerHTML: keptSlot,
    ref: fill,
  })
}

/** An island as a root of its own: the app's route, state and head contexts around one entry; a `Link` takes a path, as no route table ships. */
export function islandElement(
  component: unknown,
  props: Record<string, unknown>,
  ctx: {
    app: AppContext
    route: ResolvedRoute
    baseURL: string
    href?(path: string): string
    idPrefix: string
    slots?: { default?: string }
    navigator?: IslandContext["navigator"]
  },
): ReactElement {
  const href = islandHref(ctx, (name) => new DiagnosticError(HAMUR_E4002, { name }))
  const slot = ctx.slots?.default
  const entryProps = slot === undefined ? props : { ...props, children: slotElement(`s${ctx.idPrefix}`, slot) }
  const { app, route, baseURL, navigator } = ctx
  const tree = { components: [{ id: ISLAND_ENTRY, component, props: entryProps }] }
  const source = { app, route, baseURL, navigator, href, tree } as Source
  return rootElement(
    source,
    {
      router: { navigator, baseURL, href, route },
      // `useHead` reads the app's, which its own module brings.
      head: null,
      layout: { name: false, props: {} },
      // The server of a full page has no error store, so an island takes the app's error into its render.
      initialError: routeStateOf({ app, tree }).error,
    },
    createElement(
      EntryContext.Provider,
      { value: ISLAND_ENTRY },
      createElement(
        SlotsContext.Provider,
        { value: null },
        createElement(
          OutletContext.Provider,
          { value: null },
          createElement(component as ComponentType<Record<string, unknown>>, entryProps),
        ),
      ),
    ),
  )
}
