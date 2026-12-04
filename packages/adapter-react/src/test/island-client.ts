// Run by index.test.ts in its own process: React's client hydrates into stub containers, which needs a `window`; prints JSON.
export {}
const noop = () => {}
const reported: string[] = []
Object.assign(globalThis, {
  window: { event: undefined, HTMLIFrameElement: class {}, document: { activeElement: null, body: null } },
})
// React reads `reportError` once as it loads, and reports a recoverable error such as 424 through it.
Object.defineProperty(globalThis, "reportError", {
  configurable: true,
  writable: true,
  value: (error: unknown) => void reported.push(error instanceof Error ? error.message : String(error)),
})
const { useLayoutEffect } = await import("react")
const { createAppContext, createHead, createState } = await import("hamur/adapter")
const { hydrateIsland, unmountIsland, updateIsland } = await import("../runtime/island.ts")
type Context = Parameters<typeof hydrateIsland>[3]

const container = () =>
  ({
    nodeType: 1,
    tagName: "HAMUR-ISLAND",
    nodeName: "HAMUR-ISLAND",
    namespaceURI: "http://www.w3.org/1999/xhtml",
    ownerDocument: { nodeType: 9, addEventListener: noop, removeEventListener: noop },
    addEventListener: noop,
    removeEventListener: noop,
    firstChild: null,
    childNodes: [],
  }) as unknown as Element
const context = (idPrefix: string) =>
  ({
    app: createAppContext({ state: createState(), config: { public: {} }, head: createHead() }),
    route: {
      name: "home",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    baseURL: "/",
    idPrefix,
    slots: {},
  }) as unknown as Context
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))
const log: string[] = []
function Island({ label }: { label: string }) {
  useLayoutEffect(() => {
    log.push(`+${label}`)
    return () => void log.push(`-${label}`)
  }, [label])
  return null
}

const early = container()
hydrateIsland(early, Island, { label: "early" }, context("i0"))
unmountIsland(early)
unmountIsland(early)
await settle()
const unmountedEarly = [...log]

const changed = container()
hydrateIsland(changed, Island, { label: "first" }, context("i1"))
updateIsland(changed, { label: "second" })
await settle()
const updatedEarly = [...log]
unmountIsland(changed)
const unmountedLater = [...log]

console.log(JSON.stringify({ reported, unmountedEarly, updatedEarly, unmountedLater }))
