// Run by search.test.ts in its own process: the adapter reads `window` when it loads to tell the browser from the server; prints JSON.
export {}
Object.assign(globalThis, { window: {} })
const { Fragment, h, render } = await import("preact")
const { memo } = await import("preact/compat")
const { buildElement } = await import("../context.ts")
const { useHeldApp } = await import("../hooks/held-app.ts")
const { useSearch, useRoute } = await import("../index.ts")

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const container = {
  nodeType: 1,
  localName: "div",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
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
const MemoPage = memo(Page)
const MemoTab = memo(Tab)
const Both = () => h(Fragment, null, h(MemoPage, null), h(MemoTab, null), h(AppReader, null), h(RouteReader, null))
const app = {}
const head = {}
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
const show = (search: Record<string, unknown>) => render(buildElement(context(search) as never), container as never)
show({ page: 1 })
await wait(150)
const first = { ...renders }
show({ page: 1, tab: "a" })
await wait(150)
const afterTab = { ...renders }
show({ page: 2, tab: "a" })
await wait(150)
const afterPage = { ...renders }
await setSearch!({ page: 1 } as never)
await setSearch!(((prev: { page: number }) => ({ ...prev, page: prev.page + 1 })) as never, { replace: false } as never)
render(null, container as never)
console.log(JSON.stringify({ first, afterTab, afterPage, calls }))
