import { createRawSnippet } from "svelte"
import type { AppContext as HamurApp } from "hamur/app"
import type { IslandContext, ResolvedRoute } from "hamur/adapter"
import { DiagnosticError, setServerHTML, SLOT_ELEMENT, islandHref } from "hamur/adapter"
import type { Source } from "./store.ts"
import { createSource } from "./store.ts"
import Slotted from "./Slotted.svelte"
import { HAMUR_E4203 } from "./diagnostics/HAMUR_E4203.ts"
import type { AppState } from "./contexts.ts"
import { rootState } from "./contexts.ts"

const ISLAND_ENTRY = "island"

/**
 * The island's children as its `children` snippet: the server writes their HTML; while hydrating, Svelte adopts the
 * slot element the server wrote with its nodes, and the same HTML is written only into one Svelte creates anew.
 */
function slotSnippet(uid: string, html: string) {
  if (typeof document === "undefined")
    return createRawSnippet(() => ({ render: () => `<${SLOT_ELEMENT} uid="${uid}">${html}</${SLOT_ELEMENT}>` }))
  return createRawSnippet(() => ({
    render: () => `<${SLOT_ELEMENT} uid="${uid}"></${SLOT_ELEMENT}>`,
    setup(node: Element) {
      if (html && !node.hasChildNodes()) setServerHTML(node, html)
    },
  }))
}

/** The app state of an island's own root: one entry; a `Link` takes a path, as no route table ships. */
export function islandSource(
  component: unknown,
  props: Record<string, unknown>,
  ctx: {
    app: HamurApp
    route: ResolvedRoute
    baseURL: string
    href?(path: string): string
    idPrefix: string
    slots?: { default?: string }
    navigator?: IslandContext["navigator"]
  },
  kept: { slot?: ReturnType<typeof slotSnippet> } = {},
): Source<AppState> {
  const href = islandHref(ctx, (name) => new DiagnosticError(HAMUR_E4203, { name }))
  const slot = ctx.slots?.default
  // The entry's own `children` are the tree's, so the island gets its slot from `Slotted`.
  const entry =
    slot === undefined
      ? { id: ISLAND_ENTRY, component, props }
      : {
          id: ISLAND_ENTRY,
          component: Slotted,
          props: { component, props, slot: (kept.slot ??= slotSnippet(`s${ctx.idPrefix}`, slot)) },
        }
  const { app, route, baseURL, navigator } = ctx
  const state = rootState(
    { app, route, baseURL, navigator, href, tree: { components: [entry] }, payload: {} },
    { navigator, baseURL, href, route },
  )
  // Not enumerable: a copy of the state must not read the head, which the module of `useHead` brings.
  return createSource(Object.defineProperty(state, "head", { get: () => app.head }) as AppState)
}
