import type { AdapterIslandEntry, IslandContext } from "../adapter/types.ts"
import { logClient } from "../app/client-log.ts"
import { islandFailed, noteIslandCall } from "../app/island-run.ts"
import { chunkPrefix } from "../shared/app-id.ts"
import { parse } from "../shared/serialize.ts"

const live = new Map<string, Map<Element, { entry: AdapterIslandEntry; ctx: IslandContext }>>()

function track(entry: AdapterIslandEntry, el: Element, ctx: IslandContext): void {
  const specifier = el.getAttribute("component")
  if (!specifier) return
  let elements = live.get(specifier)
  if (!elements) live.set(specifier, (elements = new Map()))
  elements.set(el, { entry, ctx })
}

/** `hamur dev`: the island entry of a library, noting each island it starts so that `replaceIsland` can mount it again. */
export function trackedEntry(entry: AdapterIslandEntry): AdapterIslandEntry {
  return {
    hydrateIsland: (el, component, props, ctx) => {
      track(entry, el, ctx)
      return entry.hydrateIsland(el, component, props, ctx)
    },
    mountIsland: (el, component, props, ctx) => {
      track(entry, el, ctx)
      return entry.mountIsland(el, component, props, ctx)
    },
    unmountIsland: (el) => entry.unmountIsland(el),
    ...(entry.updateIsland ? { updateIsland: entry.updateIsland.bind(entry) } : {}),
  }
}

async function remount(el: Element, entry: AdapterIslandEntry, ctx: IslandContext, component: unknown): Promise<void> {
  if (islandFailed(el)) return
  entry.unmountIsland(el)
  noteIslandCall(el, "mount", (target) => entry.unmountIsland(target))
  await entry.mountIsland(el, component, parse(el.getAttribute("props") ?? "{}") as Record<string, unknown>, ctx)
}

/**
 * `hamur dev`: the module of island `key` changed, and `component` is its new default export. Each island of it in the document
 * is unmounted and mounted again with its props: its own state is lost, the page's is kept. `false` when none started.
 */
export function replaceIsland(key: string, component: unknown): boolean {
  const elements = live.get(`${chunkPrefix()}${key}`)
  let found = false
  for (const [el, { entry, ctx }] of elements ?? []) {
    if (!el.isConnected) {
      elements!.delete(el)
      continue
    }
    found = true
    remount(el, entry, ctx, component).catch((error: unknown) => logClient("error", error))
  }
  return found
}
