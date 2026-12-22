import { expect, test } from "bun:test"
import type { AdapterIslandEntry, IslandContext } from "../adapter/types.ts"
import { chunkPrefix } from "../shared/app-id.ts"
import { stringify } from "../shared/serialize.ts"
import { noteIslandImports, replaceIsland, trackedEntry, trackedLoad } from "./island-hot.ts"

const ctx = {} as IslandContext

interface FakeElement {
  isConnected: boolean
}

function island(key: string, props: Record<string, unknown> = {}) {
  const attributes: Record<string, string> = {
    component: `${chunkPrefix()}${key}`,
    props: stringify(props, "props"),
  }
  const el = { isConnected: true, childNodes: [], getAttribute: (name: string) => attributes[name] ?? null }
  return el as unknown as Element & FakeElement
}

/** An island entry that records its calls; `wait` holds each mount until it resolves. */
function recorder(wait?: () => Promise<void>) {
  const calls: string[] = []
  const running = new Map<Element, number>()
  let most = 0
  const start = (call: string) => (el: Element, component: unknown, props: Record<string, unknown>) => {
    calls.push(`${call} ${String(component)} ${JSON.stringify(props)}`)
    running.set(el, (running.get(el) ?? 0) + 1)
    most = Math.max(most, running.get(el)!)
    return wait?.()
  }
  const entry = trackedEntry({
    hydrateIsland: start("hydrate"),
    mountIsland: start("mount"),
    unmountIsland(el) {
      calls.push("unmount")
      running.set(el, (running.get(el) ?? 0) - 1)
    },
  } satisfies AdapterIslandEntry)
  return { calls, entry, most: () => most }
}

const load = (key: string) => trackedLoad(key, async () => ({}))
const flushed = () => Bun.sleep(10)

test("an edited island is unmounted and mounted again with its new component and its props, and no other island is", async () => {
  const { calls, entry } = recorder()
  await load("islands/one/A")
  await load("islands/one/B")
  void entry.hydrateIsland(island("islands/one/A", { start: 3 }), "a1", { start: 3 }, ctx)
  void entry.hydrateIsland(island("islands/one/B"), "b1", {}, ctx)
  expect(replaceIsland("islands/one/A", "a2")).toBe(true)
  await flushed()
  expect(calls).toEqual(['hydrate a1 {"start":3}', "hydrate b1 {}", "unmount", 'mount a2 {"start":3}'])
})

test("a file the islands runtime never loaded is not replaced, so the page reloads", () => {
  expect(replaceIsland("islands/page/Component", "a2")).toBe(false)
})

test("an edit that comes while the island loads is what it starts with, mounted once", async () => {
  const { calls, entry } = recorder()
  await load("islands/loading/A")
  expect(replaceIsland("islands/loading/A", "a2")).toBe(true)
  void entry.hydrateIsland(island("islands/loading/A"), "a1", {}, ctx)
  await flushed()
  expect(calls).toEqual(["mount a2 {}"])
})

test("two edits in one go are one remount, with the last", async () => {
  const { calls, entry } = recorder()
  await load("islands/twice/A")
  void entry.hydrateIsland(island("islands/twice/A"), "a1", {}, ctx)
  replaceIsland("islands/twice/A", "a2")
  replaceIsland("islands/twice/A", "a3")
  await flushed()
  expect(calls).toEqual(["hydrate a1 {}", "unmount", "mount a3 {}"])
})

test("edits that come while a mount still runs wait for it, and the island is never mounted twice at once", async () => {
  const release: Array<() => void> = []
  const { calls, entry, most } = recorder(() => new Promise<void>((resolve) => release.push(resolve)))
  await load("islands/slow/A")
  void entry.hydrateIsland(island("islands/slow/A"), "a1", {}, ctx)
  replaceIsland("islands/slow/A", "a2")
  await flushed()
  expect(calls).toEqual(["hydrate a1 {}"])
  release[0]!()
  await flushed()
  expect(calls).toEqual(["hydrate a1 {}", "unmount", "mount a2 {}"])
  replaceIsland("islands/slow/A", "a3")
  await flushed()
  replaceIsland("islands/slow/A", "a4")
  await flushed()
  release[1]!()
  await flushed()
  expect(calls).toEqual(["hydrate a1 {}", "unmount", "mount a2 {}", "unmount", "mount a4 {}"])
  expect(most()).toBe(1)
})

test("an island whose file imports the edited one, through another too, is mounted again with its own component", async () => {
  const { calls, entry } = recorder()
  await load("islands/held/Page")
  noteIslandImports("islands/held/Page", ["islands/held/Panel"])
  noteIslandImports("islands/held/Panel", ["islands/held/Part"])
  void entry.hydrateIsland(island("islands/held/Page"), "page1", {}, ctx)
  expect(replaceIsland("islands/held/Part", "part2")).toBe(true)
  await flushed()
  expect(calls).toEqual(["hydrate page1 {}", "unmount", "mount page1 {}"])
})

test("an element the page gave another island is not mounted again for an edit of the one before", async () => {
  const { calls, entry } = recorder()
  await load("islands/swap/A")
  await load("islands/swap/B")
  let key = "islands/swap/A"
  const el = {
    isConnected: true,
    childNodes: [],
    getAttribute: (name: string) => (name === "component" ? `${chunkPrefix()}${key}` : "{}"),
  } as unknown as Element
  void entry.hydrateIsland(el, "a1", {}, ctx)
  key = "islands/swap/B"
  entry.unmountIsland(el)
  void entry.mountIsland(el, "b1", {}, ctx)
  replaceIsland("islands/swap/A", "a2")
  await flushed()
  expect(calls).toEqual(["hydrate a1 {}", "unmount", "mount b1 {}"])
})

test("an island that left the page, or was unmounted, is not mounted again", async () => {
  const { calls, entry } = recorder()
  await load("islands/gone/A")
  const left = island("islands/gone/A")
  const unmounted = island("islands/gone/A")
  void entry.hydrateIsland(left, "a1", {}, ctx)
  void entry.hydrateIsland(unmounted, "a1", {}, ctx)
  replaceIsland("islands/gone/A", "a2")
  left.isConnected = false
  entry.unmountIsland(unmounted)
  await flushed()
  expect(calls).toEqual(["hydrate a1 {}", "hydrate a1 {}", "unmount"])
})
