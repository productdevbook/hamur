// Run by search.test.ts in its own process: React's client renders into a stub container, which needs a `window`; prints JSON.
export {}
const noop = () => {}
Object.assign(globalThis, {
  window: { event: undefined, HTMLIFrameElement: class {}, document: { activeElement: null, body: null } },
})
const { Fragment, createElement, memo, use } = await import("react")
const { createRoot } = await import("react-dom/client")
const { flushSync } = await import("react-dom")
const { buildElement } = await import("../context.ts")
const { useHeldApp } = await import("../hooks/held-app.ts")
const { useSearch, useRoute } = await import("../index.ts")

console.error = noop
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const container = {
  nodeType: 1,
  tagName: "DIV",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  ownerDocument: { nodeType: 9, addEventListener: noop, removeEventListener: noop },
  addEventListener: noop,
  removeEventListener: noop,
  firstChild: null,
  childNodes: [],
}

const calls: unknown[] = []
const navigator = {
  currentRoute: { path: "/posts", search: { page: 2, tab: "a" }, hash: "" },
  replace: async (to: string) => void calls.push(["replace", to]),
  navigate: async (to: string) => void calls.push(["navigate", to]),
}
const renders = { page: 0, tab: 0, app: 0, route: 0 }
const AppReader = memo(function AppReader() {
  useHeldApp()
  renders.app++
  return null
})
const RouteReader = memo(function RouteReader() {
  useRoute()
  renders.route++
  return null
})
let setSearch: ((...args: never[]) => Promise<void>) | undefined
function Page() {
  const page = useSearch((search) => (search as unknown as { page: number }).page)
  renders.page++
  setSearch = page.set as never
  return null
}
function Tab() {
  useSearch((search) => (search as unknown as { tab?: string }).tab)
  renders.tab++
  return null
}
const app = {}
const head = {}
const MemoPage = memo(Page)
const MemoTab = memo(Tab)
const Both = () =>
  createElement(
    Fragment,
    null,
    createElement(MemoPage),
    createElement(MemoTab),
    createElement(AppReader),
    createElement(RouteReader),
  )
const context = (search: Record<string, unknown>) => ({
  route: {
    name: "posts",
    path: "/posts",
    fullPath: "/posts",
    params: {},
    query: {},
    search,
    hash: "",
    meta: {},
    matched: [],
  },
  tree: { components: [{ id: "page", component: Both }] },
  app,
  head,
  href: (to: string) => to,
  baseURL: "/",
  navigator,
})
const root = createRoot(container as never)
// Sync: on a busy machine React restarts an interrupted render, and the restart counts as one more.
const show = (search: Record<string, unknown>) => flushSync(() => root.render(buildElement(context(search) as never)))
show({ page: 1 })
await wait(30)
const first = { ...renders }
show({ page: 1, tab: "a" })
await wait(30)
const afterTab = { ...renders }
show({ page: 2, tab: "a" })
await wait(30)
const afterPage = { ...renders }
await setSearch!({ page: 1 } as never)
await setSearch!(((prev: { page: number }) => ({ ...prev, page: prev.page + 1 })) as never, { replace: false } as never)
root.unmount()

const seen = { bad: 0, oldRenders: 0 }
function Old() {
  useSearch((search) => {
    const filter = (search as unknown as { filter?: { tags: string[] } }).filter
    if (!filter) seen.bad++
    return filter?.tags
  })
  seen.oldRenders++
  return null
}
const MemoOld = memo(Old)
const never = new Promise<never>(() => {})
const Suspending = () => use(never)
const other = {}
const staying = (search: Record<string, unknown>, component: () => unknown) => ({
  ...context(search),
  app: other,
  tree: { components: [{ id: "page", component }] },
})
const second = createRoot(container as never)
second.render(buildElement(staying({ filter: { tags: ["a"] } }, () => createElement(MemoOld)) as never))
await wait(30)
second.render(buildElement(staying({}, () => createElement(Suspending)) as never))
await wait(60)
second.unmount()
console.log(JSON.stringify({ first, afterTab, afterPage, calls, seen }))
