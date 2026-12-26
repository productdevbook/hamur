import { h, provide, shallowRef } from "vue"
import type { Component, FunctionalComponent } from "vue"
import type { AppContext } from "hamur/app"
import type { IslandContext, ResolvedRoute } from "hamur/adapter"
import { DiagnosticError, SLOT_ELEMENT, islandHref, setServerHTML } from "hamur/adapter"
import { HAMUR_E4105 } from "./diagnostics/HAMUR_E4105.ts"
import { EntryKey, OutletKey, SlotsKey, SlotTreesKey } from "./keys.ts"
import { usePageSuspense } from "./suspense.ts"
import { rootOf, type HamurRoot, type Source } from "./root.ts"

const ISLAND_ENTRY = "island"

/**
 * The island with its children as its default slot: the server writes their HTML; in the browser the slot element is
 * bare, which Vue hydrates keeping the nodes the server wrote, and the same HTML is written only into one Vue creates anew.
 */
function slotted(component: unknown, uid: string, html: string): FunctionalComponent {
  const fill = (node: unknown) => {
    if (node instanceof Element && html && !node.hasChildNodes()) setServerHTML(node, html)
  }
  const slot = () =>
    typeof document === "undefined" ? h(SLOT_ELEMENT, { uid, innerHTML: html }) : h(SLOT_ELEMENT, { uid, ref: fill })
  return (props) => h(component as Component, props, { default: slot })
}

/** The root of an island: the app's route, state and head around one entry; a `Link` takes a path, as no route table ships. */
export function createIslandRoot(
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
  server = false,
): HamurRoot & { setProps(props: Record<string, unknown>): Promise<void> } {
  const href = islandHref(ctx, (name) => new DiagnosticError(HAMUR_E4105, { name }))
  const slot = ctx.slots?.default
  const entry = slot === undefined ? component : slotted(component, `s${ctx.idPrefix}`, slot)
  // A new `key` in the props remounts below the boundary: as its own child, the old island would leave only after the new one's setup.
  const keyed: FunctionalComponent<{ own: Record<string, unknown> | null }> = ({ own }) =>
    h(entry as Component, own, {})
  keyed.props = ["own"]
  const { app, route, baseURL, navigator } = ctx
  const source = (own: Record<string, unknown>) =>
    ({
      app,
      route,
      baseURL,
      navigator,
      href,
      tree: { components: [{ id: ISLAND_ENTRY, component: entry, props: own }] },
    }) as Source
  const root = rootOf(source(props), {
    router: { navigator, baseURL, href, route },
    layout: () => ({ name: false, props: {} }),
    markdownPage: () => undefined,
    readsStore: () => true,
    setup(painting) {
      provide(EntryKey, () => ISLAND_ENTRY)
      provide(SlotsKey, () => null)
      provide(SlotTreesKey, () => undefined)
      provide(OutletKey, shallowRef(undefined))
      const suspense = usePageSuspense(painting)
      // Like Entry during hot updates, keep the mounted type. Only the props change within this root.
      return ({ components: [item] }) => {
        const own = item!.props ?? null
        return suspense(server ? h(entry as Component, own, {}) : h(keyed, { own }))
      }
    },
  })
  return { ...root, setProps: (own) => root.update(source(own)) }
}
