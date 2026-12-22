import type { IslandContext } from "../../packages/hamur/src/adapter/types.ts"
import { createAppContext, type AppContext } from "../../packages/hamur/src/app/app.ts"
import { createHead } from "../../packages/hamur/src/app/head.ts"
import { islandReference } from "../../packages/hamur/src/app/island.ts"
import { createState } from "../../packages/hamur/src/app/state.ts"
import { appGlobal } from "../../packages/hamur/src/shared/app-id.ts"
import { createFakeDom, type FakeElement } from "./fake-dom.ts"

export const counter = islandReference("islands/vue/Counter", "vue")
export const toggle = islandReference("islands/vue/Toggle", "vue")
export const badge = islandReference("islands/solid/Badge", "solid")

/** Answers the import of the islands runtime with a `defineIslands` that records the app of each call. */
export function recordConnects(): AppContext[] {
  const connects: AppContext[] = []
  ;(globalThis as Record<string, unknown>)[appGlobal("_import")] = async () => ({
    defineIslands: (options: { app: AppContext }) => void connects.push(options.app),
  })
  return connects
}

interface Entry {
  mountIsland(el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext): unknown
  updateIsland?(el: Element, props: Record<string, unknown>): unknown
}

/**
 * Mounts `Page`, which renders an `Island` of `counter` (`toggle` under `which: "toggle"`) and one of `badge`, into the fake
 * DOM as a browser does; with `swap`, gives it the same and then the other component.
 */
export async function islandReferences(entry: Entry, Page: unknown, { swap = true } = {}) {
  const connects = recordConnects()
  const root = createFakeDom().root
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  const route = {
    name: "",
    path: "/",
    fullPath: "/",
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  }
  const islands = () => root.descendants().filter((node) => node.localName === "hamur-island")
  const attributes = (el: FakeElement) => Object.fromEntries(el.attrs)
  await entry.mountIsland(root as unknown as Element, Page, { which: "counter" }, {
    app,
    route,
    baseURL: "/",
    idPrefix: "i0",
    slots: {},
  } as unknown as IslandContext)
  await Bun.sleep(100)
  const [first] = islands()
  const written = islands().map(attributes)
  let swapped: { kept: boolean; replaced: boolean; attributes: Record<string, string> } | undefined
  if (swap) {
    await entry.updateIsland!(root as unknown as Element, { which: "counter" })
    await Bun.sleep(100)
    const kept = islands()[0] === first
    await entry.updateIsland!(root as unknown as Element, { which: "toggle" })
    await Bun.sleep(100)
    swapped = { kept, replaced: islands()[0] !== first, attributes: attributes(islands()[0]!) }
  }
  return { written, swapped, connects: connects.map((connected) => connected === app), elements: islands() }
}
