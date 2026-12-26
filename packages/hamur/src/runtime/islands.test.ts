import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { setClientApp } from "../app/client-app.ts"
import { navigateToHref, setNavigateTarget } from "../app/redirect.ts"
import { appGlobal } from "../shared/app-id.ts"
import { resolveLinkTarget } from "../app/link.ts"
import { setLinkPlugins } from "../app/island-link.ts"
import { importChunk, installPreload, readParts, type ChunkGraph } from "./preload.ts"
import type { AdapterIslandEntry, IslandContext } from "../adapter/types.ts"
import { can, mergeDecisions, noteCall } from "../app/authz.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { setReroute } from "../shared/reroute.ts"
import { stringify } from "../shared/serialize.ts"
import { createAppContext, type AppContext } from "../app/app.ts"
import { createHead } from "../app/head.ts"
import { createState } from "../app/state.ts"
import { defineIslands } from "./define-islands.ts"
import { islandContext, swappedIslandContext } from "./island-app.ts"
import { swapHost } from "./swap-host.ts"
import {
  adoptIslandChunks,
  hydrateElement,
  ISLAND_APP_SPECIFIER,
  islandSlots,
  loadIslandChunk,
  releaseElement,
  serverMarked,
  startIslands,
  type ChunkGraphModule,
  type SwapHost,
} from "./islands.ts"

const ISLAND_APP_FILE = join(import.meta.dir, "island-app.ts")

/** `load` with the islands' app chunk served from its source, as a build's island chunk table would. */
const withApp =
  (load: (specifier: string) => Promise<{ default?: unknown }>) =>
  (specifier: string): Promise<{ default?: unknown }> =>
    specifier === ISLAND_APP_SPECIFIER ? import(ISLAND_APP_FILE) : load(specifier)

const element = (attributes: Record<string, string>) =>
  ({
    isConnected: true,
    childNodes: [],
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

test("the islands' href applies output of app/reroute.ts and the trailing slash under baseURL", () => {
  setReroute({
    output: (url) => (url.pathname.startsWith("/craft/") ? url.pathname.slice("/craft".length) : undefined),
  })
  try {
    expect(islandContext(null, {}).href!("/craft/post")).toBe("/post")
    expect(islandContext(null, { baseURL: "/docs", trailingSlash: "always" }).href!("/craft/post")).toBe("/docs/post/")
  } finally {
    setReroute(undefined)
  }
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
  swappedIslandContext(shared, adoptIslandChunks(text), sent)
  expect(can("update", document)).toBe(false)
  swappedIslandContext(shared, adoptIslandChunks(text), noteCall())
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
    adoptIslandChunks(
      stringify(
        {
          route: { name: "b", path: "/b", fullPath: "/b?t=1", query: { t: "1" } },
          state: { volume: 5, track: "two" },
          islands: true,
        },
        "payload",
      ),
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
      childNodes: [],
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
    childNodes: [],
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
    childNodes: [],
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
    childNodes: [],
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

/** A stand-in for `<hamur-island>`: attributes, children holding one server node, connected. */
class FakeIsland {
  localName = "hamur-island"
  attributes = new Map<string, string>()
  childNodes: object[] = [{ server: true }]
  isConnected = true
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null
  }
  hasAttribute(name: string): boolean {
    return this.attributes.has(name)
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value)
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name)
  }
  replaceChildren(...nodes: object[]): void {
    this.childNodes = nodes
  }
  hasChildNodes(): boolean {
    return this.childNodes.length > 0
  }
  querySelectorAll(): never[] {
    return []
  }
}

interface IslandElement extends FakeIsland {
  connectedCallback(): void
  disconnectedCallback(): void
  attributeChangedCallback?(name: string, before: string | null, after: string | null): void
}

/**
 * Runs `body` on a page with the globals the islands runtime reads, `<hamur-island>` defined by the runtime `body` starts; `make`
 * connects an element of it, and `reports` holds each `app:error` info and each logged message of the page's app.
 */
async function onIslandPage(
  body: (page: {
    make(attributes: Record<string, string | null>, children?: object[]): IslandElement
    reports: { infos: unknown[]; logged: string[] }
    settle(): Promise<void>
  }) => Promise<void>,
): Promise<void> {
  const g = globalThis as Record<string, unknown>
  const names = ["HTMLElement", "customElements", "document", "window", "location", "reportError", "MutationObserver"]
  const saved = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const))
  let defined: (new () => IslandElement) | undefined
  const reports = { infos: [] as unknown[], logged: [] as string[] }
  const values: Record<string, unknown> = {
    HTMLElement: FakeIsland,
    customElements: {
      get: () => defined,
      define: (_name: string, element: new () => IslandElement) => void (defined = element),
    },
    document: {
      getElementById: () => null,
      querySelector: () => ({}),
      querySelectorAll: () => [],
      head: null,
      addEventListener: () => {},
    },
    window: { addEventListener: () => {} },
    location: { href: "http://localhost/" },
    reportError: (error: Error) => void reports.logged.push(`${error.message} (${(error.cause as Error).message})`),
  }
  for (const name of names) Object.defineProperty(g, name, { value: values[name], configurable: true, writable: true })
  try {
    await body({
      make(attributes, children) {
        const el = new defined!()
        if (children) el.childNodes = children
        for (const [name, value] of Object.entries({
          uid: "i0",
          ssr: "",
          props: stringify({}, "props"),
          ...attributes,
        }))
          if (value !== null) el.setAttribute(name, value)
        el.connectedCallback()
        return el
      },
      reports,
      settle: () => Bun.sleep(5),
    })
  } finally {
    delete g[appGlobal("_islands")]
    for (const [name, descriptor] of saved)
      if (descriptor) Object.defineProperty(g, name, descriptor)
      else delete g[name]
  }
}

function pageApp(reports: { infos: unknown[] }): AppContext {
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  app.hooks.hook("app:error", (_error, info) => void reports.infos.push(info))
  return app
}

/** An island entry whose `hydrateIsland` and `mountIsland` fail for `Broken` as `fail` says, recording each call. */
function failingEntry(fail: (call: "hydrate" | "mount") => unknown) {
  const calls: string[] = []
  const entry: AdapterIslandEntry = {
    hydrateIsland: (el) => {
      calls.push(`hydrate ${el.getAttribute("component")}`)
      if (el.getAttribute("component")!.endsWith("Broken")) return fail("hydrate") as Promise<void>
    },
    mountIsland: (el) => {
      calls.push(`mount ${el.getAttribute("component")}`)
      if (el.getAttribute("component")!.endsWith("Broken")) return fail("mount") as Promise<void>
    },
    unmountIsland: (el) => void calls.push(`unmount ${el.getAttribute("component")}`),
    updateIsland: (el) => void calls.push(`update ${el.getAttribute("component")}`),
  }
  return { entry, calls }
}

const thrower = (message: string) => () => {
  throw new Error(message)
}

for (const [label, fail, on, phase] of [
  ["hydrateIsland that throws", thrower("hydrate broke"), "load", "hydrate"],
  ["hydrateIsland that rejects", () => Promise.reject(new Error("hydrate broke")), "load", "hydrate"],
  ['mountIsland of on="only"', thrower("mount broke"), "only", "mount"],
] as const)
  test(`${label} is one island report, the island gets its server nodes back, and another island still hydrates`, () =>
    onIslandPage(async ({ make, reports, settle }) => {
      const { entry, calls } = failingEntry(fail)
      const app = pageApp(reports)
      defineIslands({ app }, async (specifier) =>
        specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} },
      )
      const broken = make({ component: "#hamur-chunk/islands/react/Broken", library: "react", on })
      broken.replaceChildren({ client: true })
      await settle()
      make({ component: "#hamur-chunk/islands/react/Counter", library: "react" })
      await settle()
      expect(reports.infos).toEqual([{ source: "island", island: "react/Broken" }])
      expect(reports.logged).toEqual([`Island react/Broken failed to ${phase} (${phase} broke)`])
      expect(broken.childNodes).toEqual([{ server: true }])
      expect(calls).toEqual([
        `${phase} #hamur-chunk/islands/react/Broken`,
        "unmount #hamur-chunk/islands/react/Broken",
        "hydrate #hamur-chunk/islands/react/Counter",
      ])
      broken.attributeChangedCallback!("props", stringify({}, "props"), stringify({ start: 2 }, "props"))
      await settle()
      expect(calls.filter((call) => call.startsWith("update"))).toEqual([])
    }))

test("a page whose app starts on an event starts it as an island hydrates, not while its directive waits", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const { entry, calls } = failingEntry(() => {})
    let given: unknown
    entry.hydrateIsland = (el, _component, _props, ctx) => {
      calls.push(`hydrate ${el.getAttribute("component")}`)
      given = ctx.app
    }
    let see: (() => Promise<void>) | undefined
    let starts = 0
    const app = pageApp(reports)
    defineIslands({ app: async () => (starts++, app) }, async (specifier) => {
      if (specifier.includes("island-libraries/")) return entry as never
      if (specifier.includes("island-directives/")) return { default: (load: () => Promise<void>) => void (see = load) }
      return { default: () => {} }
    })
    make({ component: "#hamur-chunk/islands/react/Counter", library: "react", on: "visible" })
    await settle()
    expect([starts, calls]).toEqual([0, []])
    await see!()
    expect([starts, calls]).toEqual([1, ["hydrate #hamur-chunk/islands/react/Counter"]])
    expect(given).toBe(app)
  }))

test("on a page whose app starts on an event a failed island is one report to the started app, or logged when it does not start", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const { entry } = failingEntry(thrower("hydrate broke"))
    const app = pageApp(reports)
    let started = true
    defineIslands({ app: async () => (started ? app : Promise.reject(new Error("no app"))) }, async (specifier) =>
      specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} },
    )
    make({ component: "#hamur-chunk/islands/react/Broken", library: "react", uid: "i1" })
    await settle()
    expect(reports.infos).toEqual([{ source: "island", island: "react/Broken" }])
    expect(reports.logged).toEqual(["Island react/Broken failed to hydrate (hydrate broke)"])
    started = false
    const logged = spyOn(console, "error").mockImplementation(() => {})
    try {
      make({ component: "#hamur-chunk/islands/react/Counter", library: "react", uid: "i2" })
      await settle()
      expect(logged).toHaveBeenCalledTimes(1)
    } finally {
      logged.mockRestore()
    }
    expect(reports.infos).toHaveLength(1)
  }))

test("an island chunk that fails to import and a directive that throws are each one island report", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const { entry, calls } = failingEntry(() => {})
    const app = pageApp(reports)
    defineIslands({ app }, async (specifier) => {
      if (specifier.includes("island-libraries/")) return entry as never
      if (specifier.endsWith("islands/vue/Missing")) throw new TypeError("Failed to fetch dynamically imported module")
      if (specifier.includes("island-directives/")) return { default: thrower("directive broke") }
      return { default: () => {} }
    })
    make({ component: "#hamur-chunk/islands/vue/Missing", library: "vue", uid: "i1" })
    make({ component: "#hamur-chunk/islands/vue/Lazy", library: "vue", uid: "i2", on: "visible" })
    make({ component: "#hamur-chunk/islands/vue/Counter", library: "vue", uid: "i3" })
    await settle()
    expect(reports.infos).toHaveLength(2)
    expect(reports.infos).toContainEqual({ source: "island", island: "vue/Missing" })
    expect(reports.infos).toContainEqual({ source: "island", island: "vue/Lazy" })
    expect(reports.logged.sort()).toEqual([
      "Island vue/Lazy failed to hydrate (directive broke)",
      "Island vue/Missing failed to hydrate (Failed to fetch dynamically imported module)",
    ])
    expect(calls).toEqual(["hydrate #hamur-chunk/islands/vue/Counter"])
  }))

test("updateIsland that throws for a swap is one island report, and the failed island is not updated again", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const updates: unknown[] = []
    let host: SwapHost | undefined
    const entry: AdapterIslandEntry = {
      hydrateIsland: () => {},
      mountIsland: () => {},
      unmountIsland: () => {},
      updateIsland: (_el, props) => {
        updates.push(props)
        throw new Error("update broke")
      },
    }
    startIslands(
      {
        libraries: ["react"],
        serverIslands: (app) => void app.hooks.hook("app:error", (_error, info) => void reports.infos.push(info)),
      },
      withApp(async (specifier) =>
        specifier.includes("island-libraries/")
          ? (entry as never)
          : specifier.endsWith("/swap")
            ? { default: (given: SwapHost) => void (host = given), swapHost }
            : { default: () => {} },
      ),
    )
    const el = make({ component: "#hamur-chunk/islands/Player", library: "react" })
    await settle()
    host!.updateIsland!(el as unknown as Element, { track: "two" })
    host!.updateIsland!(el as unknown as Element, { track: "three" })
    await settle()
    expect(updates).toEqual([{ track: "two" }])
    expect(reports.infos).toEqual([{ source: "island", island: "Player" }])
    expect(reports.logged).toEqual(["Island Player failed to update (update broke)"])
  }))

/** Takes `el` out of the document and puts it back after the runtime's microtask, as a failed island's write-back of its nodes does. */
async function putBack(el: IslandElement, settle: () => Promise<void>): Promise<void> {
  el.isConnected = false
  el.disconnectedCallback()
  await settle()
  el.isConnected = true
  el.connectedCallback()
  await settle()
}

test("an island unmounted as it left the document mounts again when it is put back, on a full page and on an island page", async () => {
  await onIslandPage(async ({ make, reports, settle }) => {
    const { entry, calls } = failingEntry(() => {})
    defineIslands({ app: pageApp(reports) }, async (specifier) =>
      specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} },
    )
    const el = make({ component: "#hamur-chunk/islands/vue/Counter", library: "vue" })
    await settle()
    await putBack(el, settle)
    expect(calls).toEqual([
      "hydrate #hamur-chunk/islands/vue/Counter",
      "unmount #hamur-chunk/islands/vue/Counter",
      "mount #hamur-chunk/islands/vue/Counter",
    ])
    expect(el.hasAttribute("ssr")).toBe(false)
  })
  await onIslandPage(async ({ make, settle }) => {
    const { entry, calls } = failingEntry(() => {})
    startIslands(
      { libraries: ["react"] },
      withApp(async (specifier) =>
        specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} },
      ),
    )
    const el = make({ component: "#hamur-chunk/islands/Counter", library: "react" })
    await settle()
    await putBack(el, settle)
    el.isConnected = false
    el.disconnectedCallback()
    el.isConnected = true
    el.connectedCallback()
    await settle()
    expect(calls).toEqual([
      "hydrate #hamur-chunk/islands/Counter",
      "unmount #hamur-chunk/islands/Counter",
      "mount #hamur-chunk/islands/Counter",
    ])
  })
})

test("an island put back while it waits on its directive starts once", () =>
  onIslandPage(async ({ make, settle }) => {
    const { entry, calls } = failingEntry(() => {})
    const directives: Array<() => Promise<void>> = []
    startIslands(
      { libraries: ["react"] },
      withApp(async (specifier) => {
        if (specifier.includes("island-libraries/")) return entry as never
        if (specifier.includes("island-directives/"))
          return { default: (load: () => Promise<void>) => void directives.push(load) }
        return { default: () => {} }
      }),
    )
    make({ component: "#hamur-chunk/islands/Counter", library: "react" })
    await settle()
    const el = make({ component: "#hamur-chunk/islands/Toggle", library: "react", on: "time:1" })
    await settle()
    await putBack(el, settle)
    for (const load of directives) await load()
    await settle()
    expect(calls).toEqual(["hydrate #hamur-chunk/islands/Counter", "hydrate #hamur-chunk/islands/Toggle"])
  }))

/** The page's `MutationObserver` and the `<hamur-island>` elements it holds; each call reports one change to every observer. */
function observeMade(present: IslandElement[]) {
  const callbacks: MutationCallback[] = []
  const tell = (record: object) => {
    for (const call of callbacks) call([record] as MutationRecord[], undefined as never)
  }
  const g = globalThis as Record<string, unknown>
  g.MutationObserver = class {
    constructor(callback: MutationCallback) {
      callbacks.push(callback)
    }
    observe(): void {}
  }
  ;(g.document as { querySelectorAll: () => unknown[] }).querySelectorAll = () => present
  return {
    moved: (el: IslandElement) =>
      tell({ type: "childList", addedNodes: el.isConnected ? [el] : [], removedNodes: el.isConnected ? [] : [el] }),
    wrote: (target: IslandElement, attributeName: string, oldValue: string | null) =>
      tell({ type: "attributes", target, attributeName, oldValue, addedNodes: [], removedNodes: [] }),
  }
}

test("an island page mounts the elements an island makes under c<n>, gives them new props, and leaves the server's to its own runtime", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const { entry, calls } = failingEntry(() => {})
    const load = async (specifier: string) =>
      specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} }
    startIslands({ libraries: ["react", "vue"] }, withApp(load))
    make({ component: "#hamur-chunk/islands/Host", library: "react" })
    const early = make({ ...made({ start: 1 }) }, [])
    await settle()
    expect(calls).toEqual(["hydrate #hamur-chunk/islands/Host"])
    const app = pageApp(reports)
    const observed = observeMade([early])
    defineIslands({ app }, load)
    defineIslands({ app }, load)
    const late = make({ ...made({ start: 2 }) }, [])
    observed.moved(late)
    await settle()
    expect([early.getAttribute("uid"), late.getAttribute("uid")]).toEqual(["c0", "c1"])
    expect(calls.slice(1)).toEqual([`mount ${COUNTER}`, `mount ${COUNTER}`])
    const before = late.getAttribute("props")
    late.setAttribute("props", stringify({ start: 3 }, "props"))
    observed.wrote(late, "props", before)
    await settle()
    expect(calls.slice(3)).toEqual([`update ${COUNTER}`])
    late.isConnected = false
    late.disconnectedCallback()
    observed.moved(late)
    await settle()
    late.isConnected = true
    late.connectedCallback()
    observed.moved(late)
    await settle()
    expect(calls.slice(4)).toEqual([`unmount ${COUNTER}`, `mount ${COUNTER}`])
    expect(reports.infos).toEqual([])
  }))

test("an update that fails gives the element back the nodes from just before that update", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const { entry } = failingEntry(() => {})
    entry.updateIsland = (el) => {
      el.replaceChildren({ half: true } as never)
      throw new Error("update broke")
    }
    defineIslands({ app: pageApp(reports) }, async (specifier) =>
      specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} },
    )
    const el = make({ component: "#hamur-chunk/islands/vue/Counter", library: "vue" })
    await settle()
    const rendered = { rendered: true }
    el.replaceChildren(rendered)
    el.attributeChangedCallback!("props", stringify({}, "props"), stringify({ start: 2 }, "props"))
    await settle()
    expect(reports.logged).toEqual(["Island vue/Counter failed to update (update broke)"])
    expect(el.childNodes).toEqual([rendered])
  }))

const COUNTER = "#hamur-chunk/islands/vue/Counter"

/** An island element the server wrote that the page's client render took out of the document before any runtime ran. */
function serverElement(uid: string, props: Record<string, unknown>, extra: Record<string, string> = {}): FakeIsland {
  const el = new FakeIsland()
  for (const [name, value] of Object.entries({
    uid,
    ssr: "",
    component: COUNTER,
    library: "vue",
    on: "visible",
    props: stringify(props, "props"),
    ...extra,
  }))
    el.setAttribute(name, value)
  el.childNodes = [{ server: uid }]
  el.isConnected = false
  return el
}

/** An island entry that records each hydrate and mount with the element's `uid` as the island's id prefix. */
function recordingEntry() {
  const calls: string[] = []
  const entry: AdapterIslandEntry = {
    hydrateIsland: (_el, _component, _props, ctx) => void calls.push(`hydrate ${ctx.idPrefix}`),
    mountIsland: (_el, _component, _props, ctx) => void calls.push(`mount ${ctx.idPrefix}`),
    unmountIsland: (el) => void calls.push(`unmount ${el.getAttribute("uid")}`),
  }
  return { entry, calls }
}

const made = (props: Record<string, unknown>) => ({
  component: COUNTER,
  library: "vue",
  props: stringify(props, "props"),
  uid: null,
  ssr: null,
})

test("an element the page makes in place of a server element of the same island and props takes its nodes, uid and slot-uid, and hydrates them", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const { entry, calls } = recordingEntry()
    const server = serverElement("i3", { start: 1 }, { "slot-uid": "si3" })
    defineIslands({ app: pageApp(reports), server: [server] as unknown as Element[] }, async (specifier) =>
      specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} },
    )
    const other = make({ ...made({ start: 2 }), on: "load" }, [])
    const el = make({ ...made({ start: 1 }), on: "load" }, [])
    await settle()
    expect(el.childNodes).toEqual([{ server: "i3" }])
    expect([el.getAttribute("uid"), el.hasAttribute("ssr"), el.getAttribute("slot-uid")]).toEqual(["i3", true, "si3"])
    expect(server.hasAttribute("ssr")).toBe(false)
    expect(other.getAttribute("uid")).toBe("c0")
    expect(calls.sort()).toEqual(["hydrate i3", "mount c0"])
  }))

test("a server element's nodes go to one empty element only, never from one still in the document, and not after the route changed", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const { entry, calls } = recordingEntry()
    const kept = serverElement("i1", { start: 1 })
    kept.isConnected = true
    const left = serverElement("i2", { start: 1 })
    const written = serverElement("i3", { start: 3 })
    const later = serverElement("i4", { start: 4 })
    defineIslands(
      { app: pageApp(reports), server: [kept, left, written, later] as unknown as Element[] },
      async (specifier) => (specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} }),
    )
    const first = make({ ...made({ start: 1 }), on: "load" }, [])
    const second = make({ ...made({ start: 1 }), on: "load" }, [])
    const third = make({ ...made({ start: 3 }), on: "load" }, [{ host: true }])
    ;(globalThis.location as { href: string }).href = "http://localhost/other"
    const fourth = make({ ...made({ start: 4 }), on: "load" }, [])
    await settle()
    expect([first, second, third, fourth].map((el) => el.getAttribute("uid"))).toEqual(["i2", "c0", "c1", "c2"])
    expect(third.childNodes).toEqual([{ host: true }])
    expect([kept, written, later].every((el) => el.hasAttribute("ssr"))).toBe(true)
    expect(calls.sort()).toEqual(["hydrate i2", "mount c0", "mount c1", "mount c2"])
  }))

test("a server element that leaves while it waits on its directive keeps its nodes for the element made in its place; one an adapter took does not", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const { entry, calls } = recordingEntry()
    const waiting = serverElement("i1", { start: 1 })
    const hydrated = serverElement("i2", { start: 2 }, { on: "load" })
    defineIslands({ app: pageApp(reports), server: [waiting, hydrated] as unknown as Element[] }, async (specifier) =>
      specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} },
    )
    const defined = (globalThis.customElements as unknown as { get(): new () => IslandElement }).get()
    const upgraded = [waiting, hydrated].map((el) => {
      Object.setPrototypeOf(el, defined.prototype)
      el.isConnected = true
      ;(el as IslandElement).connectedCallback()
      return el as IslandElement
    })
    await settle()
    for (const el of upgraded) {
      el.isConnected = false
      el.disconnectedCallback()
    }
    await settle()
    const first = make({ ...made({ start: 1 }), on: "visible" }, [])
    const second = make({ ...made({ start: 2 }), on: "load" }, [])
    await settle()
    expect(first.childNodes).toEqual([{ server: "i1" }])
    expect([first.getAttribute("uid"), first.hasAttribute("ssr")]).toEqual(["i1", true])
    expect([second.getAttribute("uid"), second.hasAttribute("ssr")]).toEqual(["c0", false])
    expect(calls).toEqual(["hydrate i2", "unmount i2", "mount c0"])
  }))

test("a changed props attribute calls updateIsland with the new props, and unmounts and mounts an island whose entry has none", async () => {
  for (const updates of [true, false])
    await onIslandPage(async ({ make, settle }) => {
      const calls: unknown[] = []
      const entry: AdapterIslandEntry = {
        hydrateIsland: (_el, _component, props) => void calls.push(["hydrate", props]),
        mountIsland: (_el, _component, props) => void calls.push(["mount", props]),
        unmountIsland: () => void calls.push(["unmount"]),
        ...(updates ? { updateIsland: (_el: Element, props: unknown) => void calls.push(["update", props]) } : {}),
      }
      // A remount reads stylesheets from whatever graph an earlier test installed, so this page installs one with none.
      serveGraph(CART_GRAPH)
      installPreload("#hamur-chunk/graph", false, async () => ({}))
      islandDocument({})
      defineIslands({ app: pageApp({ infos: [] }) }, async (specifier) =>
        specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} },
      )
      const el = make({ component: COUNTER, library: "vue", props: stringify({ start: 1 }, "props") })
      await settle()
      const next = stringify({ start: 2 }, "props")
      el.setAttribute("props", next)
      el.attributeChangedCallback!("props", stringify({ start: 1 }, "props"), next)
      for (let left = 400; left > 0 && calls.length < (updates ? 2 : 3); left--) await settle()
      el.attributeChangedCallback!("props", next, next)
      await settle()
      expect(calls).toEqual([
        ["hydrate", { start: 1 }],
        ...(updates ? [["update", { start: 2 }]] : [["unmount"], ["mount", { start: 2 }]]),
      ])
    })
})

test("a removed island element unmounts after a microtask, and one moved within the task keeps its root", () =>
  onIslandPage(async ({ make, settle }) => {
    const { entry, calls } = recordingEntry()
    defineIslands({ app: pageApp({ infos: [] }) }, async (specifier) =>
      specifier.includes("island-libraries/") ? (entry as never) : { default: () => {} },
    )
    const el = make({ component: COUNTER, library: "vue" })
    await settle()
    el.isConnected = false
    el.disconnectedCallback()
    el.isConnected = true
    el.connectedCallback()
    await settle()
    expect(calls).toEqual(["hydrate i0"])
    el.isConnected = false
    el.disconnectedCallback()
    expect(calls).toEqual(["hydrate i0"])
    await Promise.resolve()
    expect(calls).toEqual(["hydrate i0", "unmount i0"])
  }))

for (const [label, order] of [
  ["put back after the library loaded", ["remove", "task", "load", "return"]],
  ["put back before the library loaded", ["remove", "task", "return", "load"]],
  ["moved within the task before the library loaded", ["remove", "return", "load"]],
  [
    "removed, put back and removed again before the library loaded, then put back",
    ["remove", "task", "return", "task", "remove", "task", "load", "return"],
  ],
] as const)
  test(`an island whose library was loading as it left the document hydrates once when it is ${label}`, () =>
    onIslandPage(async ({ make, reports, settle }) => {
      const { entry, calls } = recordingEntry()
      const library = Promise.withResolvers<never>()
      defineIslands({ app: pageApp(reports) }, (specifier) =>
        specifier.includes("island-libraries/") ? library.promise : Promise.resolve({ default: () => {} }),
      )
      const el = make({ component: COUNTER, library: "vue" })
      for (const step of order) {
        if (step === "remove") {
          el.isConnected = false
          el.disconnectedCallback()
        } else if (step === "return") {
          el.isConnected = true
          el.connectedCallback()
        } else {
          if (step === "load") library.resolve(entry as never)
          await settle()
        }
      }
      await settle()
      expect(calls).toEqual(["hydrate i0"])
      expect(reports.infos).toEqual([])
    }))

/** Writes `attributes` on `el` as a host does, calling the element's callback for each. */
function rewrite(el: IslandElement, attributes: Record<string, string>): void {
  for (const [name, value] of Object.entries(attributes)) {
    const before = el.getAttribute(name)
    el.setAttribute(name, value)
    el.attributeChangedCallback!(name, before, value)
  }
}

const TOGGLE = "#hamur-chunk/islands/react/Toggle"

test("an element given another component unmounts the old island and mounts the new one, also after a failure and before a directive fired", async () => {
  for (const [on, broken] of [
    ["load", false],
    ["load", true],
    ["visible", false],
  ] as const)
    await onIslandPage(async ({ make, reports, settle }) => {
      const calls: string[] = []
      const directives: Array<() => Promise<void>> = []
      const entry = (library: string): AdapterIslandEntry => ({
        hydrateIsland: () => {
          calls.push(`hydrate ${library}`)
          if (broken) throw new Error("hydrate broke")
        },
        mountIsland: (_el, _component, props) => void calls.push(`mount ${library} ${props.start}`),
        unmountIsland: () => void calls.push(`unmount ${library}`),
        updateIsland: () => void calls.push(`update ${library}`),
      })
      serveGraph(CART_GRAPH)
      installPreload("#hamur-chunk/graph", false, async () => ({}))
      islandDocument({})
      defineIslands({ app: pageApp(reports) }, async (specifier) => {
        if (specifier.includes("island-libraries/")) return entry(specifier.split("/").pop()!) as never
        if (specifier.includes("island-directives/"))
          return { default: (load: () => Promise<void>) => void directives.push(load) }
        return { default: () => {} }
      })
      const el = make({ component: COUNTER, library: "vue", on, props: stringify({ start: 1 }, "props") })
      await settle()
      rewrite(el, { component: TOGGLE, library: "react", props: stringify({ start: 2 }, "props") })
      await settle()
      if (on === "visible") {
        await directives[0]!()
        expect(calls).toEqual([])
        await directives[1]!()
      }
      await settle()
      expect(calls.filter((call) => call.startsWith("update"))).toEqual([])
      expect(calls.at(-1)).toBe("mount react 2")
      if (on === "visible") expect(calls).toEqual(["mount react 2"])
      else expect(calls).toContain("unmount vue")
      expect(reports.infos).toHaveLength(broken ? 1 : 0)
      expect(el.hasAttribute("ssr")).toBe(false)
    })
})

test("a click on a link inside an island of a fully hydrated page navigates on the client; one with a modifier, another target or outside an island does not", () =>
  onIslandPage(async () => {
    const g = globalThis as Record<string, unknown>
    const saved = g.HTMLAnchorElement
    let click: ((event: Event) => void) | undefined
    g.window = { addEventListener: (_type: string, fn: (event: Event) => void) => void (click = fn) }
    class Anchor {
      constructor(private readonly attributes: Record<string, string>) {}
      getAttribute(name: string): string | null {
        return this.attributes[name] ?? null
      }
      hasAttribute(name: string): boolean {
        return name in this.attributes
      }
    }
    g.HTMLAnchorElement = Anchor
    const navigated: string[] = []
    setNavigateTarget({
      origin: "http://localhost",
      href: String,
      navigator: { navigate: async (to: string) => void navigated.push(to) } as never,
    })
    try {
      defineIslands({ app: pageApp({ infos: [] }) }, async () => ({ default: () => {} }))
      const island = (library: string | null) => ({
        localName: "hamur-island",
        hasAttribute: (name: string) => name === "library" && library !== null,
      })
      const press = (path: unknown[], init: Partial<MouseEvent> = {}) => {
        let prevented = false
        click!({
          button: 0,
          defaultPrevented: false,
          metaKey: false,
          ctrlKey: false,
          shiftKey: false,
          altKey: false,
          composedPath: () => path,
          preventDefault: () => void (prevented = true),
          ...init,
        } as unknown as Event)
        return prevented
      }
      const link = (href: string, extra: Record<string, string> = {}) => new Anchor({ href, ...extra })
      expect(press([link("/next"), island("vue")])).toBe(true)
      expect(press([link("/modified"), island("vue")], { metaKey: true })).toBe(false)
      expect(press([link("/blank", { target: "_blank" }), island("vue")])).toBe(false)
      expect(press([link("/outside"), { localName: "main" }])).toBe(false)
      expect(press([link("/plain"), island(null)])).toBe(false)
      expect(navigated).toEqual(["http://localhost/next"])
    } finally {
      setNavigateTarget(undefined)
      if (saved === undefined) delete g.HTMLAnchorElement
      else g.HTMLAnchorElement = saved
    }
  }))

test("an element without ssr is mounted under c<n> when its directive calls for it, after its stylesheet link loaded", () =>
  onIslandPage(async ({ make, settle }) => {
    const links: Array<{ rel?: string; href?: string; listeners: Map<string, () => void> }> = []
    const { entry, calls } = recordingEntry()
    const directives: Array<() => Promise<void>> = []
    serveGraph({
      keys: ["islands/vue/Counter"],
      imports: [[]],
      dynamic: {},
      files: ["0123456789abcdef"],
      styles: ["fedcba9876543210"],
      css: { "islands/vue/Counter": 0 },
    })
    installPreload("#hamur-chunk/graph", false, async () => ({}))
    islandDocument({})
    const doc = globalThis.document as unknown as Record<string, unknown>
    doc.createElement = () => {
      const listeners = new Map<string, () => void>()
      return { listeners, addEventListener: (type: string, fn: () => void) => void listeners.set(type, fn) }
    }
    doc.head = { append: (link: (typeof links)[number]) => void links.push(link) }
    const marks = new Map<string, string>()
    doc.querySelectorAll = () =>
      links.map((link) => ({
        getAttribute: (name: string) => (name === "href" ? link.href : (marks.get(name) ?? null)),
        setAttribute: (name: string, value: string) => void marks.set(name, value),
      }))
    defineIslands({ app: pageApp({ infos: [] }) }, async (specifier) => {
      if (specifier.includes("island-libraries/")) return entry as never
      if (specifier.includes("island-directives/"))
        return { default: (load: () => Promise<void>) => void directives.push(load) }
      return { default: () => {} }
    })
    const el = make({ ...made({ start: 1 }), on: "visible" }, [])
    await settle()
    expect(el.getAttribute("uid")).toBe("c0")
    expect(calls).toEqual([])
    void directives[0]!()
    for (let left = 400; left > 0 && links.length === 0; left--) await settle()
    expect(links.map((link) => [link.rel, link.href])).toEqual([["stylesheet", "/_hamur/fedcba9876543210.css"]])
    await settle()
    expect(calls).toEqual([])
    links[0]!.listeners.get("load")!()
    await settle()
    expect(calls).toEqual(["mount c0"])
    const second = make({ ...made({ start: 2 }), on: "load" }, [])
    await settle()
    expect(second.getAttribute("uid")).toBe("c1")
    expect(calls).toEqual(["mount c0", "mount c1"])
    expect(links).toHaveLength(1)
    expect([...marks]).toEqual([["data-hamur-component", ""]])
  }))

/** Sets the page's payload to `payload` and its import map to name the chunk graph `/_hamur/g.json`. */
function islandDocument(payload: Record<string, unknown>): void {
  const doc = globalThis.document as unknown as Record<string, unknown>
  doc.getElementById = () => ({ textContent: stringify(payload, "payload") })
  doc.querySelector = (selector: string) =>
    selector === 'script[type="importmap"]'
      ? { textContent: JSON.stringify({ imports: { "#hamur-chunk/graph": "/_hamur/g.json" } }) }
      : {}
}

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
  delete (globalThis as Record<string, unknown>)[appGlobal("_islands")]
})

/** Answers every `fetch` with `graph` and records each URL asked. */
function serveGraph(graph: ChunkGraph): string[] {
  const fetched: string[] = []
  globalThis.fetch = (async (url: string) => (
    fetched.push(String(url)),
    Response.json(graph)
  )) as unknown as typeof fetch
  return fetched
}

const CART_GRAPH: ChunkGraph = {
  keys: ["islands/Cart"],
  imports: [[]],
  dynamic: {},
  files: ["0123456789abcdef"],
  styles: [],
  css: {},
}

/**
 * Runs `body` with a folder holding `counter.js`, `swap.js` and `entry.js`, the files an island chunk table names; `entry.js` is a
 * library's island entry whose `hydrated` lists each component it hydrated.
 */
async function withChunkFiles(
  body: (files: { counter: string; swap: string; entry: string; hydrated: unknown[] }) => Promise<void>,
): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-island-table-"))
  try {
    const counter = join(dir, "counter.js")
    const swap = join(dir, "swap.js")
    const entry = join(dir, "entry.js")
    await writeFile(counter, `export default "table counter";\n`)
    await writeFile(swap, `export default () => {};\nexport const swapHost = () => ({});\n`)
    await writeFile(
      entry,
      `export const hydrated = [];\nexport const hydrateIsland = (_el, component) => void hydrated.push(component);\nexport const mountIsland = () => {};\nexport const unmountIsland = () => {};\n`,
    )
    const { hydrated } = (await import(entry)) as { hydrated: unknown[] }
    await body({ counter, swap, entry, hydrated })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test("an island page imports a chunk its payload's table names by that URL and never requests the chunk graph", () =>
  withChunkFiles(({ counter, swap, entry, hydrated }) =>
    onIslandPage(async ({ make, settle }) => {
      const requested: string[] = []
      const fetched = serveGraph(CART_GRAPH)
      installPreload("#hamur-chunk/graph", false, async (specifier) => {
        requested.push(specifier)
        return {}
      })
      islandDocument({
        islands: true,
        chunks: {
          "#hamur-chunk/islands/Counter": counter,
          "#hamur-chunk/island-libraries/react": entry,
          "#hamur-chunk/island-app": ISLAND_APP_FILE,
          "#hamur-chunk/swap": swap,
        },
      })
      let graphs = 0
      startIslands({ libraries: ["react"], chunkGraph: async () => (graphs++, { importChunk, readParts }) })
      make({ component: "#hamur-chunk/islands/Counter", library: "react" })
      for (let left = 400; left > 0 && hydrated.length === 0; left--) await settle()
      expect(hydrated).toEqual(["table counter"])
      expect(requested).toEqual([])
      expect(fetched).toEqual([])
      expect(graphs).toBe(0)
    }),
  ))

test("the chunk graph's reader loads once when its own chunk has an import() that the graph answers", () =>
  withChunkFiles(({ swap }) =>
    onIslandPage(async ({ settle }) => {
      const importer = globalThis.__hamur_import
      globalThis.__hamur_import = undefined
      const reader = join(await mkdtemp(join(tmpdir(), "hamur-graph-reader-")), "reader.js")
      await writeFile(reader, "export const read = []\nexport const readParts = (keys) => void read.push(...keys)\n")
      try {
        const graph = "#hamur-chunk/chunk-graph"
        islandDocument({
          islands: true,
          chunks: {
            [graph]: reader,
            "#hamur-chunk/islands/Counter": swap,
            "#hamur-chunk/swap": swap,
            "#hamur-chunk/island-waiting": join(import.meta.dir, "waiting-chunks.ts"),
          },
          waiting: { keys: [], of: {}, loads: { "islands/Counter": ["islands/Counter"], "chunk-graph": ["merged"] } },
        })
        startIslands({
          libraries: [],
          chunkGraph: () => globalThis.__hamur_import!(graph) as Promise<ChunkGraphModule>,
        })
        await loadIslandChunk("#hamur-chunk/islands/Counter")
        for (let left = 20; left > 0; left--) await settle()
        expect(((await import(reader)) as { read: string[] }).read).toEqual(["islands/Counter"])
      } finally {
        globalThis.__hamur_import = importer
        await rm(dirname(reader), { recursive: true, force: true })
      }
    }),
  ))

test("an island element the page's table does not name, as a server island's answer brings, resolves through the chunk graph", () =>
  withChunkFiles(({ swap, entry, hydrated }) =>
    onIslandPage(async ({ make, settle }) => {
      const requested: string[] = []
      const fetched = serveGraph(CART_GRAPH)
      installPreload("#hamur-chunk/graph", false, async (specifier) => {
        requested.push(specifier)
        return { default: `from ${specifier}` }
      })
      islandDocument({
        islands: true,
        chunks: {
          "#hamur-chunk/island-libraries/react": entry,
          "#hamur-chunk/island-app": ISLAND_APP_FILE,
          "#hamur-chunk/swap": swap,
        },
      })
      let graphs = 0
      startIslands({ libraries: ["react"], chunkGraph: async () => (graphs++, { importChunk, readParts }) })
      make({ component: "#hamur-chunk/islands/Cart", library: "react" })
      await settle()
      expect(hydrated).toEqual(["from /_hamur/0123456789abcdef.js"])
      expect(fetched).toEqual(["/_hamur/g.json"])
      expect(requested).toEqual(["/_hamur/0123456789abcdef.js"])
      expect(graphs).toBe(1)
    }),
  ))

test("an island chunk's own import() of a chunk the table does not name loads the chunk graph module once and resolves through the graph", () =>
  withChunkFiles(({ swap }) =>
    onIslandPage(async () => {
      const importer = globalThis.__hamur_import
      globalThis.__hamur_import = undefined
      try {
        const fetched = serveGraph(CART_GRAPH)
        islandDocument({ islands: true, chunks: { "#hamur-chunk/swap": swap } })
        let graphs = 0
        startIslands({
          libraries: ["react"],
          chunkGraph: async () => {
            graphs++
            installPreload("#hamur-chunk/graph", false, async (specifier) => ({ default: `from ${specifier}` }))
            return { importChunk, readParts }
          },
        })
        expect(await globalThis.__hamur_import!("#hamur-chunk/islands/Cart")).toEqual({
          default: "from /_hamur/0123456789abcdef.js",
        })
        expect(fetched).toEqual(["/_hamur/g.json"])
        expect(graphs).toBe(1)
      } finally {
        globalThis.__hamur_import = importer
      }
    }),
  ))

test("after a swap to a page without islands, a chunk loads through the chunk graph module, imported by the URL an island page gave it", () =>
  withChunkFiles(({ swap }) =>
    onIslandPage(async () => {
      const importer = globalThis.__hamur_import
      globalThis.__hamur_import = undefined
      const graph = swap.replace(/swap\.js$/, "graph.js")
      await writeFile(
        graph,
        `export const importChunk = async (specifier) => ({ default: "graph gave " + specifier });\n`,
      )
      try {
        islandDocument({ islands: true, chunks: { "#hamur-chunk/swap": swap, "#hamur-chunk/chunk-graph": graph } })
        startIslands({
          libraries: ["react"],
          chunkGraph: () => globalThis.__hamur_import!("#hamur-chunk/chunk-graph") as Promise<ChunkGraphModule>,
        })
        adoptIslandChunks(undefined)
        expect(await globalThis.__hamur_import!("#hamur-chunk/islands/Cart")).toEqual({
          default: "graph gave #hamur-chunk/islands/Cart",
        })
      } finally {
        globalThis.__hamur_import = importer
      }
    }),
  ))

test("an island chunk that fails to load is the island's failure: app:error with source island, its server HTML kept, no app:chunkError", () =>
  withChunkFiles(({ swap, entry, hydrated }) =>
    onIslandPage(async ({ make, reports, settle }) => {
      const chunkErrors: unknown[] = []
      const clientApp = pageApp({ infos: [] })
      clientApp.hooks.hook("app:chunkError", (info) => void chunkErrors.push(info))
      setClientApp(clientApp)
      try {
        serveGraph(CART_GRAPH)
        installPreload("#hamur-chunk/graph", false, async () => {
          throw new TypeError("Failed to fetch dynamically imported module")
        })
        islandDocument({
          islands: true,
          chunks: {
            "#hamur-chunk/island-libraries/react": entry,
            "#hamur-chunk/island-app": ISLAND_APP_FILE,
            "#hamur-chunk/swap": swap,
          },
        })
        startIslands({
          libraries: ["react"],
          serverIslands: (app) => void app.hooks.hook("app:error", (_error, info) => void reports.infos.push(info)),
        })
        const el = make({ component: "#hamur-chunk/islands/Cart", library: "react" })
        await settle()
        expect(hydrated).toEqual([])
        expect(reports.infos).toEqual([{ source: "island", island: "Cart" }])
        expect(reports.logged).toEqual(["Island Cart failed to hydrate (Failed to fetch dynamically imported module)"])
        expect(el.childNodes).toEqual([{ server: true }])
        expect(chunkErrors).toEqual([])
      } finally {
        setClientApp(undefined)
      }
    }),
  ))

/** A chunk loader whose `island-libraries/` chunk is `entry`, whose swap chunk's default is `swap`, and every other chunk an empty component. */
const withEntry = (entry: AdapterIslandEntry, swap: (host: SwapHost) => void = () => {}) =>
  withApp(async (specifier: string) =>
    specifier.includes("island-libraries/")
      ? (entry as never)
      : specifier.endsWith("/swap")
        ? { default: swap, swapHost }
        : { default: () => {} },
  )

test("a swap takes page scripts from the CDN's or the app's own directory of built files, and from none when that is the root", () => {
  const assets = (options: { builtBaseURL: string; buildAssetsDir?: string; cdnURL?: string }) =>
    swapHost({
      marked: new WeakSet(),
      baseURL: "/started/",
      pluginWait: 0,
      adopt: () => ({}),
      app: () => undefined,
      settle: (next) => next,
      plugins: [],
      loadIslandApp: () => Promise.reject(new Error("not asked for")),
      hold() {},
      entryOf: () => undefined,
      fail() {},
      ...options,
    }).assets
  expect(assets({ builtBaseURL: "/docs/" })).toBe("/docs/_hamur/")
  expect(assets({ builtBaseURL: "/", buildAssetsDir: "/files/", cdnURL: "" })).toBe("/files/")
  expect(assets({ builtBaseURL: "/docs/", buildAssetsDir: "/_hamur/", cdnURL: "https://cdn.test/app/" })).toBe(
    "https://cdn.test/app/_hamur/",
  )
  expect(assets({ builtBaseURL: "/", buildAssetsDir: "/" })).toBeUndefined()
})

test("an island page's client plugins run once on the islands' app, with the payload's module data, before any island hydrates", () =>
  onIslandPage(async ({ make, settle }) => {
    islandDocument({ islands: true, modules: { greeting: "hej" }, plugins: ["greeting.ts"] })
    const order: string[] = []
    const greetings: unknown[] = []
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    let runs = 0
    startIslands(
      {
        libraries: ["react"],
        plugins: [
          {
            name: "greeting",
            file: "greeting.ts",
            load: async () => ({
              default: async (app: AppContext) => {
                runs++
                await held
                order.push("plugin")
                return { provide: { greeting: app.modulePayload.greeting } }
              },
            }),
          },
          { name: "server-side" },
        ],
      },
      withEntry({
        hydrateIsland: (_el, _component, _props, ctx) => {
          order.push("hydrate")
          greetings.push((ctx.app as unknown as { greeting: unknown }).greeting)
        },
        mountIsland: () => {},
        unmountIsland: () => {},
      }),
    )
    make({ component: "#hamur-chunk/islands/Counter", library: "react" })
    make({ component: "#hamur-chunk/islands/Other", uid: "i1", library: "react" })
    await settle()
    expect(order).toEqual([])
    release()
    await settle()
    expect(order).toEqual(["plugin", "hydrate", "hydrate"])
    expect(greetings).toEqual(["hej", "hej"])
    expect(runs).toBe(1)
  }))

test("a client plugin that throws on an island page is one plugin report, and the islands hydrate all the same", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    islandDocument({ islands: true, plugins: ["broken.ts"] })
    const { entry, calls } = failingEntry(() => {})
    startIslands(
      {
        libraries: ["react"],
        serverIslands: (app) => void app.hooks.hook("app:error", (_error, info) => void reports.infos.push(info)),
        plugins: [
          {
            name: "broken",
            file: "broken.ts",
            load: async () => ({
              default: (app: AppContext) => {
                navigateToHref("/elsewhere")
                return { provide: { never: app } }
              },
            }),
          },
        ],
      },
      withEntry(entry),
    )
    make({ component: "#hamur-chunk/islands/Counter", library: "react" })
    make({ component: "#hamur-chunk/islands/Other", uid: "i1", library: "react" })
    await settle()
    expect(calls).toEqual(["hydrate #hamur-chunk/islands/Counter", "hydrate #hamur-chunk/islands/Other"])
    expect(reports.infos).toEqual([{ source: "plugin" }])
    expect(reports.logged).toEqual([])
  }))

test("an island page marks itself, so the redirect of a handler's answer loads a document where no navigator exists", () =>
  onIslandPage(async () => {
    islandDocument({ islands: true })
    startIslands(
      { libraries: ["react"] },
      withEntry({ hydrateIsland: () => {}, mountIsland: () => {}, unmountIsland: () => {} }),
    )
    expect((globalThis as Record<string, unknown>)[appGlobal("_islands")]).toBeFunction()
  }))

test("a plugin that waits on app:mounted holds the islands no longer than the wait, and app:mounted fires once", () =>
  onIslandPage(async ({ make, settle }) => {
    islandDocument({ islands: true, plugins: ["after-mount.ts"] })
    const order: string[] = []
    startIslands(
      {
        libraries: ["react"],
        pluginWait: 20,
        plugins: [
          {
            name: "after-mount",
            file: "after-mount.ts",
            load: async () => ({
              default: async (app: AppContext) => {
                app.hooks.hook("app:mounted", () => void order.push("mounted"))
                await new Promise<void>((resolve) => app.hooks.hook("app:mounted", () => resolve()))
                order.push("plugin done")
              },
            }),
          },
        ],
      },
      withEntry({ hydrateIsland: () => void order.push("hydrate"), mountIsland: () => {}, unmountIsland: () => {} }),
    )
    make({ component: "#hamur-chunk/islands/Counter", library: "react" })
    await settle()
    expect(order).toEqual([])
    await Bun.sleep(40)
    expect([...order].sort()).toEqual(["hydrate", "mounted", "plugin done"])
  }))

test("a swap adopts the new payload's module data, and its islands hydrate once its page:start and page:finish ran", () =>
  onIslandPage(async ({ make, settle }) => {
    islandDocument({ islands: true, route: { path: "/" }, modules: { i18n: { locale: "en" }, old: 1 } })
    const order: string[] = []
    let host: SwapHost | undefined
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    let shown: AppContext | undefined
    startIslands(
      {
        libraries: ["react"],
        serverIslands: (app) => {
          app.hooks.hook("page:start", async (route) => {
            order.push(`start ${route.path} ${JSON.stringify(app.modulePayload)}`)
            await held
          })
          app.hooks.hook("page:finish", (route) => void order.push(`finish ${route.path}`))
        },
      },
      withEntry(
        {
          hydrateIsland: (el, _component, _props, ctx) => {
            shown = ctx.app
            order.push(`hydrate ${el.getAttribute("component")} at ${ctx.route.path}`)
          },
          mountIsland: () => {},
          unmountIsland: () => {},
        },
        (given: SwapHost) => void (host = given),
      ),
    )
    await settle()
    host!.adopt(
      stringify({ islands: true, route: { path: "/fr" }, modules: { i18n: { locale: "fr" } } }, "payload"),
      0,
      "push",
    )
    make({ component: "#hamur-chunk/islands/Counter", library: "react" })
    await settle()
    expect(order).toEqual([`start /fr {"i18n":{"locale":"fr"}}`])
    release()
    await settle()
    expect(order).toEqual([
      `start /fr {"i18n":{"locale":"fr"}}`,
      "finish /fr",
      "hydrate #hamur-chunk/islands/Counter at /fr",
    ])
    expect(shown!.modulePayload).toEqual({ i18n: { locale: "fr" } })
  }))

const quietEntry: AdapterIslandEntry = { hydrateIsland: () => {}, mountIsland: () => {}, unmountIsland: () => {} }

test("an island page loads only the plugins its payload lists, and each plugin a loaded one names in dependsOn", () =>
  onIslandPage(async ({ make, settle }) => {
    islandDocument({ islands: true, plugins: ["i18n.ts"] })
    const loaded: string[] = []
    const ran: string[] = []
    const record = (name: string, plugin: unknown) => ({
      name,
      file: `${name}.ts`,
      load: async () => {
        loaded.push(name)
        return { default: plugin }
      },
    })
    startIslands(
      {
        libraries: ["react"],
        plugins: [
          record("base", () => void ran.push("base")),
          record("i18n", { dependsOn: ["base"], setup: () => void ran.push("i18n") }),
          record("seo", () => void ran.push("seo")),
          { name: "server-side" },
        ],
      },
      withEntry(quietEntry),
    )
    make({ component: "#hamur-chunk/islands/Counter", library: "react" })
    await settle()
    expect(ran).toEqual(["base", "i18n"])
    expect(loaded).not.toContain("seo")
  }))

test("an island page runs a dependency of a dependency when both have names other than their files", () =>
  onIslandPage(async ({ make, settle }) => {
    islandDocument({ islands: true, plugins: ["a.ts"] })
    const ran: string[] = []
    const record = (file: string, plugin: unknown) => ({
      name: file,
      file: `${file}.ts`,
      load: async () => ({ default: plugin }),
    })
    startIslands(
      {
        libraries: ["react"],
        plugins: [
          record("c", { name: "base", setup: () => void ran.push("base") }),
          record("b", { name: "middle", dependsOn: ["base"], setup: () => void ran.push("middle") }),
          record("a", { dependsOn: ["middle"], setup: () => void ran.push("top") }),
        ],
      },
      withEntry(quietEntry),
    )
    make({ component: "#hamur-chunk/islands/Counter", library: "react" })
    await settle()
    expect(ran).toEqual(["base", "middle", "top"])
  }))

test("a swap's page:start and page:finish say how the page was reached", () =>
  onIslandPage(async ({ settle }) => {
    islandDocument({ islands: true, route: { path: "/" } })
    const seen: string[] = []
    let host: SwapHost | undefined
    startIslands(
      {
        libraries: ["react"],
        serverIslands: (app) => {
          app.hooks.hook("page:start", (route, info) => void seen.push(`start ${route.path} ${info?.action}`))
          app.hooks.hook("page:finish", (route, info) => void seen.push(`finish ${route.path} ${info?.action}`))
        },
      },
      withEntry(quietEntry, (given: SwapHost) => void (host = given)),
    )
    await settle()
    host!.adopt(stringify({ islands: true, route: { path: "/a" } }, "payload"), 0, "pop")
    await settle()
    host!.adopt(stringify({ islands: true, route: { path: "/b" } }, "payload"), 0, "replace")
    await settle()
    expect(seen).toEqual(["start /a pop", "finish /a pop", "start /b replace", "finish /b replace"])
  }))

test("a page that lists no plugin loads none and makes no islands' app for an island that does not read it", () =>
  onIslandPage(async ({ make, settle }) => {
    islandDocument({ islands: true })
    const { load, loads } = spiedLoad({ html: quietEntry })
    let loaded = 0
    startIslands(
      {
        libraries: ["html"],
        appLibraries: [],
        plugins: [
          {
            name: "i18n",
            file: "i18n.ts",
            load: async () => {
              loaded++
              return { default: () => {} }
            },
          },
        ],
      },
      load,
    )
    make({ component: "#hamur-chunk/islands/html/Clock", library: "html" })
    await settle()
    expect(loaded).toBe(0)
    expect(appLoads(loads)).toBe(0)
  }))

test("a swap runs the island plugins its page adds before its page:start, once, and never with app:mounted", () =>
  onIslandPage(async ({ make, settle }) => {
    islandDocument({ islands: true, route: { path: "/" } })
    const order: string[] = []
    let host: SwapHost | undefined
    let runs = 0
    startIslands(
      {
        libraries: ["react"],
        plugins: [
          {
            name: "late",
            file: "late.ts",
            load: async () => ({
              default: (app: AppContext) => {
                runs++
                order.push("plugin")
                app.hooks.hook("app:mounted", () => void order.push("mounted"))
                app.hooks.hook("page:start", (route) => void order.push(`start ${route.path}`))
              },
            }),
          },
        ],
      },
      withEntry(
        {
          hydrateIsland: (_el, _component, _props, ctx) => void order.push(`hydrate at ${ctx.route.path}`),
          mountIsland: () => {},
          unmountIsland: () => {},
        },
        (given: SwapHost) => void (host = given),
      ),
    )
    await settle()
    expect(order).toEqual([])
    host!.adopt(stringify({ islands: true, route: { path: "/b" }, plugins: ["late.ts"] }, "payload"), 0, "push")
    make({ component: "#hamur-chunk/islands/Counter", library: "react" })
    await settle()
    host!.adopt(stringify({ islands: true, route: { path: "/c" }, plugins: ["late.ts"] }, "payload"), 0, "push")
    await settle()
    expect(order).toEqual(["plugin", "start /b", "hydrate at /b", "start /c"])
    expect(runs).toBe(1)
  }))

test("a Link an island renders in the browser warns once per page when a link plugin does not run on it", () =>
  onIslandPage(async ({ make, settle }) => {
    islandDocument({ islands: true, route: { path: "/" } })
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    const PLUGIN = "@hamur/i18n/src/runtime/plugin.ts"
    let shown: AppContext | undefined
    let host: SwapHost | undefined
    setLinkPlugins([PLUGIN])
    try {
      startIslands(
        {
          libraries: ["react"],
          plugins: [{ name: "plugin", file: PLUGIN, load: async () => ({ default: () => {} }) }],
        },
        withEntry(
          {
            hydrateIsland: (_el, _component, _props, ctx) => void (shown = ctx.app),
            mountIsland: () => {},
            unmountIsland: () => {},
          },
          (given: SwapHost) => void (host = given),
        ),
      )
      make({ component: "#hamur-chunk/islands/Counter", library: "react" })
      await settle()
      resolveLinkTarget(shown, "/about", {})
      resolveLinkTarget(shown, "/contact", {})
      resolveLinkTarget(shown, "https://example.com/", {})
      const message = (to: string) =>
        `Link to "${to}" in an island is not resolved by plugin ${PLUGIN}, which does not run on this island page: no island rendered a Link on the server`
      expect(warn.mock.calls).toEqual([[message("/about")]])
      host!.adopt(stringify({ islands: true, route: { path: "/next" } }, "payload"), 0, "push")
      await settle()
      resolveLinkTarget(shown, "/again", {})
      expect(warn.mock.calls).toEqual([[message("/about")], [message("/again")]])
      host!.adopt(stringify({ islands: true, route: { path: "/fr" }, plugins: [PLUGIN] }, "payload"), 0, "push")
      await settle()
      resolveLinkTarget(shown, "/fr/later", {})
      expect(warn.mock.calls).toHaveLength(2)
    } finally {
      setLinkPlugins([])
      warn.mockRestore()
    }
  }))

/**
 * A chunk loader of a page with `entries` as its libraries' island entries, `swap` as the swap module's default, and the islands'
 * app from its source, handing each app it makes to `made`; `loads` lists each specifier it was asked for.
 */
function spiedLoad(
  entries: Record<string, AdapterIslandEntry>,
  { swap = () => {}, made }: { swap?: (host: SwapHost) => void; made?: (app: AppContext) => void } = {},
) {
  const loads: string[] = []
  const load = async (specifier: string): Promise<{ default?: unknown }> => {
    loads.push(specifier)
    if (specifier === ISLAND_APP_SPECIFIER) {
      const real = (await import(ISLAND_APP_FILE)) as typeof import("./island-app.ts")
      return {
        ...real,
        islandContext: (...args: Parameters<typeof real.islandContext>) => {
          const context = real.islandContext(...args)
          made?.(context.app)
          return context
        },
      } as never
    }
    const library = /island-libraries\/(.+)$/.exec(specifier)?.[1]
    if (library) return entries[library] as never
    return specifier.endsWith("/swap") ? ({ default: swap, swapHost } as never) : { default: () => {} }
  }
  return { load, loads }
}

const appLoads = (loads: string[]) => loads.filter((specifier) => specifier === ISLAND_APP_SPECIFIER).length

test("an island of a library that does not read the islands' app hydrates without loading it, and the first island of one that reads it loads it once", () =>
  onIslandPage(async ({ make, settle }) => {
    const seen: string[] = []
    const entry = (library: string): AdapterIslandEntry => ({
      hydrateIsland: (el, _component, _props, ctx) =>
        void seen.push(`${library} ${el.getAttribute("uid")}${library === "react" ? ` ${typeof ctx.app.state}` : ""}`),
      mountIsland: () => {},
      unmountIsland: () => {},
    })
    const { load, loads } = spiedLoad({ html: entry("html"), react: entry("react") })
    startIslands({ libraries: ["react", "html"], appLibraries: ["react"] }, load)
    make({ component: "#hamur-chunk/islands/html/Counter", library: "html" })
    await settle()
    expect(seen).toEqual(["html i0"])
    expect(appLoads(loads)).toBe(0)
    make({ component: "#hamur-chunk/islands/Like", library: "react", uid: "i1" })
    make({ component: "#hamur-chunk/islands/Other", library: "react", uid: "i2" })
    await settle()
    expect(seen).toEqual(["html i0", "react i1 object", "react i2 object"])
    expect(appLoads(loads)).toBe(1)
  }))

for (const page of ["an island page", "a fully hydrated page"] as const)
  test(`on ${page} an island of a library that sets islandApp: false gets the route and baseURL, and an app that throws`, () =>
    onIslandPage(async ({ make, reports, settle }) => {
      islandDocument({ islands: true, route: { path: "/post" } })
      const read: unknown[] = []
      const html: AdapterIslandEntry = {
        hydrateIsland: (_el, _component, _props, ctx) => {
          read.push(ctx.route.path, ctx.baseURL, ctx.idPrefix)
          try {
            read.push(ctx.app)
          } catch (error) {
            read.push(error)
          }
        },
        mountIsland: () => {},
        unmountIsland: () => {},
      }
      const { load } = spiedLoad({ html })
      if (page === "an island page") startIslands({ libraries: ["html"], appLibraries: [] }, load)
      else defineIslands({ app: pageApp(reports), appLibraries: [] }, load)
      make({ component: "#hamur-chunk/islands/html/Counter", library: "html", uid: "i3" })
      await settle()
      expect(read.slice(0, 3)).toEqual([page === "an island page" ? "/post" : "/", "/", "i3"])
      const error = read[3] as DiagnosticError
      expect(error).toBeInstanceOf(DiagnosticError)
      expect(error.code).toBe("HAMUR_E3077")
      expect(error.text).toBe(
        "IslandContext.app is not given to html islands: @hamur/adapter-html sets islandApp: false",
      )
    }))

test("a swap between two pages of html islands loads no islands' app, and the islands it brings read the new route", () =>
  onIslandPage(async ({ make, settle }) => {
    islandDocument({ islands: true, route: { path: "/a" } })
    const routes: string[] = []
    let host: SwapHost | undefined
    const html: AdapterIslandEntry = {
      hydrateIsland: (_el, _component, _props, ctx) => void routes.push(ctx.route.path),
      mountIsland: () => {},
      unmountIsland: () => {},
    }
    const { load, loads } = spiedLoad({ html }, { swap: (given) => void (host = given) })
    startIslands({ libraries: ["html"], appLibraries: [] }, load)
    make({ component: "#hamur-chunk/islands/html/Counter", library: "html" })
    await settle()
    host!.adopt(stringify({ islands: true, route: { path: "/b" } }, "payload"), 0, "push")
    make({ component: "#hamur-chunk/islands/html/Counter", library: "html", uid: "i1" })
    await settle()
    expect(routes).toEqual(["/a", "/b"])
    expect(appLoads(loads)).toBe(0)
  }))

test("an island of a library that does not read the islands' app that fails is one island report through app:error, once the app loaded", () =>
  onIslandPage(async ({ make, reports, settle }) => {
    const html: AdapterIslandEntry = {
      hydrateIsland: thrower("hydrate broke"),
      mountIsland: () => {},
      unmountIsland: () => {},
    }
    const { load, loads } = spiedLoad(
      { html },
      { made: (app) => void app.hooks.hook("app:error", (_error, info) => void reports.infos.push(info)) },
    )
    startIslands({ libraries: ["html"], appLibraries: [] }, load)
    const el = make({ component: "#hamur-chunk/islands/html/Broken", library: "html" })
    el.replaceChildren({ client: true })
    await settle()
    expect(reports.infos).toEqual([{ source: "island", island: "html/Broken" }])
    expect(reports.logged).toEqual(["Island html/Broken failed to hydrate (hydrate broke)"])
    expect(el.childNodes).toEqual([{ server: true }])
    expect(appLoads(loads)).toBe(1)
  }))
