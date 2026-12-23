import type { VNode } from "preact"
import { createElement } from "preact"
import type { AppContext } from "hamur/app"
import type { IslandContext, ResolvedRoute } from "hamur/adapter"
import { DiagnosticError, routeStateOf, setServerHTML, emptyServerHTML, SLOT_ELEMENT, islandHref } from "hamur/adapter"
import { HAMUR_E4402 } from "./diagnostics/HAMUR_E4402.ts"
import { EntryContext, OutletContext, SlotsContext } from "./contexts.ts"
import type { Source } from "./root.ts"
import { rootElement } from "./root.ts"

const ISLAND_ENTRY = "island"

let keptSlot: { __html: string } | undefined

/**
 * The island's children, in the slot element `uid` names: the server writes their HTML; Preact does not apply an empty
 * `dangerouslySetInnerHTML` while hydrating, so the browser keeps the nodes the server wrote and writes the same HTML only into a
 * slot element it creates anew.
 */
function slotElement(uid: string, html: string): VNode {
  if (typeof window === "undefined")
    return createElement(SLOT_ELEMENT, { uid, dangerouslySetInnerHTML: { __html: html } }) as VNode
  // Preact assigns `__html` to `innerHTML` on a new element, which Trusted Types refuses as a string.
  keptSlot ??= { __html: emptyServerHTML() as string }
  const fill = (node: Element | null) => {
    if (node && html && !node.hasChildNodes()) setServerHTML(node, html)
  }
  return createElement(SLOT_ELEMENT, { uid, dangerouslySetInnerHTML: keptSlot, ref: fill }) as VNode
}

/** An island as a root of its own: the app's route, state and head contexts around one entry, its `useId` values under the island's `uid`; a `Link` takes a path, as no route table ships. */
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
): VNode {
  const href = islandHref(ctx, (name) => new DiagnosticError(HAMUR_E4402, { name }))
  const slot = ctx.slots?.default
  const entryProps = slot === undefined ? props : { ...props, children: slotElement(`s${ctx.idPrefix}`, slot) }
  const { app, route, baseURL, navigator } = ctx
  const tree = { components: [{ id: ISLAND_ENTRY, component, props: entryProps }] }
  const root: VNode & { __m?: [string, number] } = rootElement(
    { app, route, baseURL, navigator, href, tree } as Source,
    {
      router: { navigator, baseURL, href, route },
      // `useHead` reads the app's, which its own module brings.
      head: null,
      layout: { name: false, props: {} },
      error: { store: app.error, initial: routeStateOf({ tree }).error },
    },
    createElement(
      EntryContext.Provider as never,
      { value: ISLAND_ENTRY },
      createElement(
        SlotsContext.Provider as never,
        { value: null },
        createElement(
          OutletContext.Provider as never,
          { value: null },
          createElement(component as never, entryProps) as VNode,
        ),
      ),
    ),
  )
  // Preact's `useId` counts from the nearest vnode holding its mangled `_mask`, else the root; seeding it gives each island `P<uid>-<n>`.
  root.__m = [ctx.idPrefix, 0]
  return root
}
