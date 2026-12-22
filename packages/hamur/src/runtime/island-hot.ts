import type { AdapterIslandEntry, IslandContext } from "../adapter/types.ts"
import { logClient } from "../app/client-log.ts"
import { LIBRARY_CHUNKS } from "../app/island-keys.ts"
import { islandFailed, noteIslandCall } from "../app/island-run.ts"
import { chunkPrefix } from "../shared/app-id.ts"
import { parse } from "../shared/serialize.ts"
import { editedSinceLoad } from "./client-bundle.ts"
import { bounded } from "./islands.ts"

/** How long a remount waits for the call that started the island, so that one whose promise never settles still takes an edit. */
const SETTLE_MS = 1000

interface Started {
  entry: AdapterIslandEntry
  ctx: IslandContext
  component: unknown
  /** `versions` of its key as it started. */
  version: number
  settled: Promise<unknown>
  remounting?: true
}

/** The islands started in the document, by chunk key. */
const live = new Map<string, Map<Element, Started>>()
/** The default export of the last version of an edited island that ran. */
const newest = new Map<string, unknown>()
const versions = new Map<string, number>()
/** The islands each island's file imports, directly or through other files, by chunk key. */
const imported = new Map<string, readonly string[]>()
/** The chunk keys the islands runtime loaded; a page that imports an island's file as a component loads none. */
const loaded = new Set<string>()

const keyOf = (el: Element): string => (el.getAttribute("component") ?? "").slice(chunkPrefix().length)
const versionOf = (key: string): number => versions.get(key) ?? 0

const release = (entry: AdapterIslandEntry) => (el: Element) => {
  // Not by `keyOf`: when the page changed the element's `component`, it already names the next island.
  for (const elements of live.values()) elements.delete(el)
  entry.unmountIsland(el)
}

function begin(
  el: Element,
  { entry, ctx, component }: Pick<Started, "entry" | "ctx" | "component">,
  start: (component: unknown) => void | Promise<void>,
): void | Promise<void> {
  const key = keyOf(el)
  // An edit that came between the load of the island's module and this call left `component` behind.
  const current = newest.has(key) ? newest.get(key) : component
  const started: Started = { entry, ctx, component: current, version: versionOf(key), settled: Promise.resolve() }
  let elements = live.get(key)
  if (!elements) live.set(key, (elements = new Map()))
  elements.set(el, started)
  const running = start(current)
  started.settled = Promise.resolve(running)
  return running
}

/**
 * The island entry of a library, noting each island it starts so that `replaceIsland` can mount it again. After an edit the
 * server's HTML may be of the code before it, so an island that starts then is mounted, not hydrated.
 */
export function trackedEntry(entry: AdapterIslandEntry): AdapterIslandEntry {
  const tracked: AdapterIslandEntry = {
    hydrateIsland: (el, component, props, ctx) => {
      if (editedSinceLoad() || newest.has(keyOf(el))) {
        noteIslandCall(el, "mount", release(entry))
        return tracked.mountIsland(el, component, props, ctx)
      }
      return begin(el, { entry, ctx, component }, (current) => entry.hydrateIsland(el, current, props, ctx))
    },
    mountIsland: (el, component, props, ctx) =>
      begin(el, { entry, ctx, component }, (current) => entry.mountIsland(el, current, props, ctx)),
    unmountIsland: release(entry),
    ...(entry.updateIsland ? { updateIsland: entry.updateIsland.bind(entry) } : {}),
  }
  return tracked
}

/** Loads the module of island chunk `key` for the islands runtime; a library's island entry comes as `trackedEntry`. */
export function trackedLoad(key: string, load: () => Promise<unknown>): Promise<unknown> {
  loaded.add(key)
  return key.startsWith(LIBRARY_CHUNKS) ? load().then((entry) => trackedEntry(entry as AdapterIslandEntry)) : load()
}

/** The islands the file of island `key` imports, directly or through other files: an edit of one of them mounts `key` again too. */
export function noteIslandImports(key: string, keys: readonly string[]): void {
  imported.set(key, keys)
}

function holdersOf(key: string): Set<string> {
  const keys = new Set([key])
  for (const held of keys) for (const [importer, list] of imported) if (list.includes(held)) keys.add(importer)
  return keys
}

async function remount(key: string, el: Element, started: Started): Promise<void> {
  if (started.remounting) return
  started.remounting = true
  await bounded(started.settled, SETTLE_MS)
  if (live.get(key)?.get(el) !== started || !el.isConnected || islandFailed(el)) return
  const { entry, ctx, component } = started
  release(entry)(el)
  noteIslandCall(el, "mount", release(entry))
  const props = parse(el.getAttribute("props") ?? "{}") as Record<string, unknown>
  await begin(el, { entry, ctx, component }, (current) => entry.mountIsland(el, current, props, ctx))
}

let flushing: ReturnType<typeof setTimeout> | undefined

function flush(): void {
  flushing = undefined
  for (const [key, elements] of live)
    for (const [el, started] of elements)
      if (started.version !== versionOf(key))
        remount(key, el, started).catch((error: unknown) => logClient("error", error))
}

/**
 * The module of island `key` changed, and `component` is its new default export. Each island of it in the document, and of each
 * island whose file imports it, is unmounted and mounted again with its props: its own state is lost, the page's is kept. One
 * still starting is mounted again once it started, and edits that come meanwhile are one remount, with the last. `false` when
 * the islands runtime loaded none of them.
 */
export function replaceIsland(key: string, component: unknown): boolean {
  newest.set(key, component)
  const keys = holdersOf(key)
  for (const holder of keys) versions.set(holder, versionOf(holder) + 1)
  if (![...keys].some((holder) => loaded.has(holder))) return false
  // Bun calls this before it runs the other modules of the same update, which the island may import.
  flushing ??= setTimeout(flush)
  return true
}
