import type { Accessor, Component } from "solid-js"
import { createComponent, merge } from "solid-js"
import type { JSX } from "@solidjs/web"
import { Dynamic, dynamic, isServer } from "@solidjs/web"
import type { AppContext as HamurApp } from "hamur/app"
import type { IslandContext, ResolvedRoute } from "hamur/adapter"
import { DiagnosticError, setServerHTML, SLOT_ELEMENT, islandHref } from "hamur/adapter"
import { HAMUR_E4303 } from "./diagnostics/HAMUR_E4303.ts"
import type { AppState } from "./contexts.ts"
import { AppContext, LevelContext, rootState } from "./contexts.ts"

const SlotElement = dynamic(() => SLOT_ELEMENT, { static: true }) as Component<Record<string, unknown>>

const ISLAND_ENTRY = "island"

/** The slot element an island root last made and the node it rendered, which an update reuses only while that node is still in the document. */
export interface IslandSlot {
  element?: JSX.Element
  node?: Element
}

/**
 * The island's children: the server writes their HTML; in the browser the slot element has no children, which keeps
 * the nodes the server wrote while hydrating, and the same HTML is written only into one Solid creates anew.
 */
function slotElement(uid: string, html: string, kept?: IslandSlot): JSX.Element {
  if (isServer) return createComponent(SlotElement, { uid, innerHTML: html })
  const fill = (node: Element) => {
    if (kept) kept.node = node
    if (html && !node.hasChildNodes()) setServerHTML(node, html)
  }
  return createComponent(SlotElement, { uid, ref: fill })
}

/** The app state of an island's own root: one entry; a `Link` takes a path, as no route table ships. */
export function islandState(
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
  kept: IslandSlot = {},
  update = false,
): AppState {
  const href = islandHref(ctx, (name) => new DiagnosticError(HAMUR_E4303, { name }))
  const slot = ctx.slots?.default
  const entryProps =
    slot === undefined
      ? props
      : Object.defineProperty({ ...props }, "children", {
          enumerable: true,
          get: () =>
            update && kept.element !== undefined && kept.node?.isConnected
              ? kept.element
              : (kept.element = slotElement(`s${ctx.idPrefix}`, slot, kept)),
        })
  const { app, route, baseURL, navigator } = ctx
  const state = rootState(
    {
      app,
      route,
      baseURL,
      navigator,
      href,
      tree: { components: [{ id: ISLAND_ENTRY, component, props: entryProps }] },
      payload: {},
    },
    { navigator, baseURL, href, route },
  )
  // Not enumerable: a copy of the state must not read the head, which the module of `useHead` brings.
  return Object.defineProperty(state, "head", { get: () => app.head }) as AppState
}

/** The root of an island on the server and in the browser: its one entry without what nests a page's levels, whose boundaries and kept pages an island has none of. */
export function IslandRoot(props: { state: Accessor<AppState> }): JSX.Element {
  const entry = () => props.state().components[0]
  return createComponent(AppContext, {
    value: props.state,
    get children() {
      return createComponent(LevelContext, {
        value: { state: props.state, index: 0 },
        get children() {
          return createComponent(
            Dynamic as Component<Record<string, unknown>>,
            merge(() => entry()?.props ?? {}, {
              get component() {
                return entry()?.component
              },
            }),
          )
        },
      })
    },
  })
}
