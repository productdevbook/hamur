import { expect, test } from "bun:test"
import type { AdapterIslandEntry, IslandContext } from "../adapter/types.ts"
import { can, mergeDecisions, noteCall } from "../app/authz.ts"
import { stringify } from "../shared/serialize.ts"
import {
  hydrateElement,
  islandContext,
  islandSlots,
  releaseElement,
  serverMarked,
  swappedIslandContext,
} from "./islands.ts"

const element = (attributes: Record<string, string>) =>
  ({
    isConnected: true,
    getAttribute: (name: string) => attributes[name] ?? null,
    querySelectorAll: () => [],
  }) as unknown as Element

test("the islands share one app context and the frozen route the server rendered them with", () => {
  const text = stringify(
    {
      route: { name: "post", path: "/post", fullPath: "/post?a=1", params: {}, query: { a: "1" }, search: {} },
      state: { likes: 3 },
      config: { public: { site: "x" } },
      islands: true,
    },
    "payload",
  )
  const shared = islandContext(text, { baseURL: "/docs" })
  expect(shared.route).toEqual({
    name: "post",
    path: "/post",
    fullPath: "/post?a=1",
    params: {},
    query: { a: "1" },
    search: {},
    hash: "",
    meta: {},
    matched: [],
  } as never)
  expect(Object.isFrozen(shared.route) && Object.isFrozen(shared.route.query)).toBe(true)
  expect(shared.app.state.get("likes")).toBe(3)
  expect(shared.app.config.public).toEqual({ site: "x" })
  expect(shared.app.config.runtimeApp?.baseURL).toBe("/docs/")
  expect(shared.baseURL).toBe("/docs/")
})

test("a swap whose page was asked for before a logout does not bring the decisions back", () => {
  const document = { type: "Document", id: "swap" }
  const text = stringify(
    {
      islands: true,
      modules: { authz: { principal: 'User::"ada"', decisions: { 'Document::"swap"': { update: 1 } } } },
    },
    "payload",
  )
  const shared = islandContext(text, {})
  expect(can("update", document)).toBe(true)
  const sent = noteCall()
  mergeDecisions({ principal: null, decisions: {} })
  swappedIslandContext(shared, text, sent)
  expect(can("update", document)).toBe(false)
  swappedIslandContext(shared, text, noteCall())
  expect(can("update", document)).toBe(true)
})

test("the islands a swap brings in share the page's app, read the new route and only the state keys the store does not hold", () => {
  const shared = islandContext(
    stringify({ route: { name: "a", path: "/a", fullPath: "/a" }, state: { volume: 3 }, islands: true }, "payload"),
    {},
  )
  shared.app.state.set("volume", 7)
  const next = swappedIslandContext(
    shared,
    stringify(
      {
        route: { name: "b", path: "/b", fullPath: "/b?t=1", query: { t: "1" } },
        state: { volume: 5, track: "two" },
        islands: true,
      },
      "payload",
    ),
  )
  expect(next.app).toBe(shared.app)
  expect(next.route).toMatchObject({
    name: "b",
    path: "/b",
    fullPath: "/b?t=1",
    query: { t: "1" },
    hash: "",
    meta: {},
    matched: [],
  })
  expect(Object.isFrozen(next.route)).toBe(true)
  expect([next.app.state.get("volume"), next.app.state.get("track")]).toEqual([7, "two"])
  expect(shared.route.name).toBe("a")
})

test("an island removed while its chunk loads, as by a swap, is never hydrated", async () => {
  const calls: string[] = []
  const adapter: AdapterIslandEntry = {
    hydrateIsland: () => void calls.push("hydrate"),
    mountIsland: () => void calls.push("mount"),
    unmountIsland: () => {},
  }
  for (const on of ["load", "only"]) {
    const attributes: Record<string, string> = { uid: "i0", component: "#hamur-chunk/islands/Counter", on }
    const el = {
      isConnected: true,
      getAttribute: (name: string) => attributes[name] ?? null,
      querySelectorAll: () => [],
    } as unknown as { isConnected: boolean } & Element
    await hydrateElement(
      el,
      adapter,
      islandContext(null, {}),
      async () => (((el as { isConnected: boolean }).isConnected = false), { default: function Counter() {} }),
    )
  }
  expect(calls).toEqual([])
})

test("a swap trusts the swap links, partials and islands outside any island's element, and the head's children", () => {
  const inIsland = { closest: (selector: string) => (selector === "hamur-island" ? {} : null) }
  const outside = { closest: () => null }
  const nav = { parentElement: outside } as unknown as Element
  const forged = { parentElement: inIsland } as unknown as Element
  const top = { parentElement: null } as unknown as Element
  const style = {} as Element
  expect(serverMarked({ querySelectorAll: () => [nav, forged, top], head: { children: [style] } })).toEqual([
    nav,
    top,
    style,
  ])
})

test("an island element loads its chunk and hydrates with its parsed props under its uid", async () => {
  const calls: Array<[unknown, Record<string, unknown>, IslandContext]> = []
  const adapter: AdapterIslandEntry = {
    hydrateIsland: (_el, component, props, ctx) => void calls.push([component, props, ctx]),
    mountIsland: () => {},
    unmountIsland: () => {},
  }
  const shared = islandContext(null, {})
  function Counter() {}
  const loaded: string[] = []
  await hydrateElement(
    element({
      uid: "i2",
      component: "#hamur-chunk/islands/Counter",
      on: "load",
      props: stringify({ when: new Date(5) }, "props"),
    }),
    adapter,
    shared,
    async (specifier) => (loaded.push(specifier), { default: Counter }),
  )
  expect(loaded).toEqual(["#hamur-chunk/islands/Counter"])
  expect(calls[0]![0]).toBe(Counter)
  expect(calls[0]![1]).toEqual({ when: new Date(5) })
  expect(calls[0]![2]).toMatchObject({ idPrefix: "i2", slots: {}, app: shared.app, route: shared.route })
})

test("an adapter given as a loader is awaited with the island's chunk, and only when the island hydrates", async () => {
  const calls: string[] = []
  const adapter: AdapterIslandEntry = {
    hydrateIsland: () => void calls.push("hydrate"),
    mountIsland: () => {},
    unmountIsland: () => {},
  }
  let asked = 0
  const loadAdapter = async () => (asked++, adapter)
  await hydrateElement(
    element({ uid: "i0", component: "#hamur-chunk/islands/Like", library: "svelte", on: "load" }),
    loadAdapter,
    islandContext(null, {}),
    async () => ({ default: function Like() {} }),
  )
  expect([asked, calls]).toEqual([1, ["hydrate"]])
  let go: (() => Promise<void>) | undefined
  await hydrateElement(
    element({ uid: "i1", component: "#hamur-chunk/islands/Like", library: "svelte", on: "visible" }),
    loadAdapter,
    islandContext(null, {}),
    async (specifier) =>
      specifier.includes("island-directives")
        ? { default: (load: () => Promise<void>) => void (go = load) }
        : { default: function Like() {} },
  )
  expect(asked).toBe(1)
  await go!()
  expect([asked, calls]).toEqual([2, ["hydrate", "hydrate"]])
})

/** An island element holding `slots`, each `[uid, owner, html]`: `owner` "own" for a slot whose nearest island is this one. */
function slotted(attributes: Record<string, string>, slots: Array<[string | null, "own" | "inner", string]>) {
  const inner = {} as Element
  const island = {
    isConnected: true,
    getAttribute: (name: string) => attributes[name] ?? null,
    querySelectorAll: (selector: string) =>
      selector === "hamur-slot"
        ? slots.map(([uid, owner, html]) => ({
            getAttribute: (name: string) => (name === "uid" ? uid : null),
            closest: () => (owner === "own" ? island : inner),
            innerHTML: html,
          }))
        : [],
  } as unknown as Element
  return island
}

test("an island's slot HTML is read from its own hamur-slot whose uid its slot-uid names, never from a slot of an island inside it", () => {
  expect(
    islandSlots(
      slotted({ "slot-uid": "si0" }, [
        ["si1", "inner", "<p>inner</p>"],
        ["si0", "own", "<p>own</p>"],
      ]),
    ),
  ).toEqual({ default: "<p>own</p>" })
  expect(islandSlots(element({}))).toEqual({})
})

test("an island the server gave no children gets none, though markup it renders itself holds a hamur-slot", () => {
  expect(
    islandSlots(
      slotted({}, [
        ["si0", "own", "<img src=x onerror=alert(1)>"],
        [null, "own", "<b>forged</b>"],
      ]),
    ),
  ).toEqual({})
})

test("a second slot of the island's uid, written by its own markup, leaves the island with empty slot HTML", () => {
  expect(
    islandSlots(
      slotted({ "slot-uid": "si0" }, [
        ["si0", "own", "<b>forged</b>"],
        ["si0", "own", "<p>own</p>"],
      ]),
    ),
  ).toEqual({ default: "" })
})

test("the slot HTML is read when the element connects, before its chunk loads, so a nested island hydrating meanwhile does not change it", async () => {
  const calls: IslandContext[] = []
  const adapter: AdapterIslandEntry = {
    hydrateIsland: (_el, _component, _props, ctx) => void calls.push(ctx),
    mountIsland: () => {},
    unmountIsland: () => {},
  }
  const slot: [string, "own", string] = ["si0", "own", "<p>server</p>"]
  const el = slotted(
    {
      uid: "i0",
      component: "#hamur-chunk/islands/Panel",
      on: "load",
      props: stringify({}, "props"),
      "slot-uid": "si0",
    },
    [slot],
  )
  await hydrateElement(el, adapter, islandContext(null, {}), async () => {
    slot[2] = "<p>hydrated by the inner island</p>"
    return { default: function Panel() {} }
  })
  expect(calls[0]!.slots).toEqual({ default: "<p>server</p>" })
})

test("an island element that left the document is unmounted, one moved back within the task is not, and one gone before its trigger never hydrates", async () => {
  const unmounted: Element[] = []
  const hydrated: Element[] = []
  const adapter: AdapterIslandEntry = {
    hydrateIsland: (el) => void hydrated.push(el),
    mountIsland: () => {},
    unmountIsland: (el) => void unmounted.push(el),
  }
  const connected = { moved: false, lazy: true }
  const gone = { isConnected: false } as unknown as Element
  const moved = {
    get isConnected() {
      return connected.moved
    },
  } as unknown as Element
  releaseElement(gone, adapter)
  releaseElement(moved, adapter)
  connected.moved = true
  await Promise.resolve()
  expect(unmounted).toEqual([gone])
  const attributes: Record<string, string> = {
    uid: "i3",
    component: "#hamur-chunk/islands/Counter",
    on: "idle",
    props: stringify({}, "props"),
  }
  const lazy = {
    get isConnected() {
      return connected.lazy
    },
    getAttribute: (name: string) => attributes[name] ?? null,
    querySelectorAll: () => [],
  } as unknown as Element
  let go: (() => Promise<void>) | undefined
  await hydrateElement(lazy, adapter, islandContext(null, {}), async (specifier) =>
    specifier.includes("island-directives")
      ? { default: (load: () => Promise<void>) => void (go = load) }
      : { default: function Counter() {} },
  )
  connected.lazy = false
  await go?.()
  expect(hydrated).toEqual([])
})

test("an island waiting on its directive hydrates with the props the server rendered, then updates to the props its element has", async () => {
  const seen: unknown[] = []
  const adapter: AdapterIslandEntry = {
    hydrateIsland: (_el, _component, props) => void seen.push(["hydrate", props]),
    mountIsland: () => {},
    unmountIsland: () => {},
    updateIsland: (_el, props) => void seen.push(["update", props]),
  }
  const attributes: Record<string, string> = {
    uid: "i4",
    component: "#hamur-chunk/islands/Counter",
    on: "idle",
    props: stringify({ track: "one" }, "props"),
  }
  const lazy = {
    isConnected: true,
    getAttribute: (name: string) => attributes[name] ?? null,
    querySelectorAll: () => [],
  } as unknown as Element
  let go: (() => Promise<void>) | undefined
  await hydrateElement(lazy, adapter, islandContext(null, {}), async (specifier) =>
    specifier.includes("island-directives")
      ? { default: (load: () => Promise<void>) => void (go = load) }
      : { default: function Counter() {} },
  )
  attributes.props = stringify({ track: "two" }, "props")
  await go?.()
  expect(seen).toEqual([
    ["hydrate", { track: "one" }],
    ["update", { track: "two" }],
  ])
})

function recorder() {
  const calls: Array<[string, unknown, Record<string, unknown>]> = []
  const adapter: AdapterIslandEntry = {
    hydrateIsland: (_el, component, props) => void calls.push(["hydrate", component, props]),
    mountIsland: (_el, component, props) => void calls.push(["mount", component, props]),
    unmountIsland: () => {},
  }
  return { calls, adapter }
}

test("an only island loads its chunk and mounts at once, with no directive module", async () => {
  const { calls, adapter } = recorder()
  function Counter() {}
  const loaded: string[] = []
  await hydrateElement(
    element({
      uid: "i0",
      component: "#hamur-chunk/islands/Counter",
      on: "only",
      props: stringify({ start: 1 }, "props"),
    }),
    adapter,
    islandContext(null, {}),
    async (specifier) => (loaded.push(specifier), { default: Counter }),
  )
  expect(loaded).toEqual(["#hamur-chunk/islands/Counter"])
  expect(calls).toEqual([["mount", Counter, { start: 1 }]])
})

test("a directive island loads only its directive module, and the island chunk once the directive calls load", async () => {
  const { calls, adapter } = recorder()
  function Counter() {}
  const loaded: string[] = []
  const seen: Array<[unknown, Element]> = []
  const gate: { go?: () => Promise<void> } = {}
  const el = element({
    uid: "i1",
    component: "#hamur-chunk/islands/Counter",
    on: "media:(max-width: 600px)",
    props: stringify({}, "props"),
  })
  const load = async (specifier: string) => {
    loaded.push(specifier)
    if (specifier.startsWith("#hamur-chunk/island-directives/")) {
      return {
        default: (go: () => Promise<void>, options: unknown, at: Element) => {
          seen.push([options, at])
          gate.go = go
        },
      }
    }
    return { default: Counter }
  }
  await hydrateElement(el, adapter, islandContext(null, {}), load)
  expect(loaded).toEqual(["#hamur-chunk/island-directives/media"])
  expect(seen).toEqual([["(max-width: 600px)", el]])
  expect(calls).toEqual([])
  await gate.go?.()
  await gate.go?.()
  expect(loaded).toEqual(["#hamur-chunk/island-directives/media", "#hamur-chunk/islands/Counter"])
  expect(calls).toEqual([["hydrate", Counter, {}]])
})

test("a directive without options gets undefined", async () => {
  const { adapter } = recorder()
  const seen: unknown[] = []
  await hydrateElement(
    element({ uid: "i0", component: "#hamur-chunk/islands/Counter", on: "visible" }),
    adapter,
    islandContext(null, {}),
    async (specifier) =>
      specifier === "#hamur-chunk/island-directives/visible"
        ? { default: (_go: unknown, options: unknown) => void seen.push(options) }
        : { default: () => {} },
  )
  expect(seen).toEqual([undefined])
})

test("a module's directive gets its options as the serializer's text parses them, and loads the island chunk on load", async () => {
  const { calls, adapter } = recorder()
  function Counter() {}
  const loaded: string[] = []
  const seen: unknown[] = []
  const gate: { go?: () => Promise<void> } = {}
  const on = `hover:${stringify({ delay: 200, since: new Date(0) }, "options")}`
  await hydrateElement(
    element({ uid: "i0", component: "#hamur-chunk/islands/Counter", on, props: stringify({}, "props") }),
    adapter,
    islandContext(null, {}),
    async (specifier) => {
      loaded.push(specifier)
      if (specifier !== "#hamur-chunk/island-directives/hover") return { default: Counter }
      return {
        default: (go: () => Promise<void>, options: unknown) => {
          seen.push(options)
          gate.go = go
        },
      }
    },
  )
  expect(loaded).toEqual(["#hamur-chunk/island-directives/hover"])
  expect(seen).toEqual([{ delay: 200, since: new Date(0) }])
  await gate.go?.()
  expect(loaded).toEqual(["#hamur-chunk/island-directives/hover", "#hamur-chunk/islands/Counter"])
  expect(calls).toEqual([["hydrate", Counter, {}]])
})
