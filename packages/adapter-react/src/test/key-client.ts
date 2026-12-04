// Run by index.test.ts in its own process: React's client renders into a stub container, which needs a `window`; prints JSON.
export {}
const noop = () => {}
Object.assign(globalThis, {
  window: { event: undefined, HTMLIFrameElement: class {}, document: { activeElement: null, body: null } },
})
const { useLayoutEffect } = await import("react")
const { mount, update } = await import("../runtime/client.ts")
type Context = Parameters<typeof update>[0]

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
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))
let mounted = 0
function Page() {
  useLayoutEffect(() => void mounted++, [])
  return null
}
const context = (key?: string) =>
  ({
    url: new URL("http://localhost/p"),
    route: { name: "p", path: "/p", fullPath: "/p", params: {}, query: {}, hash: "", meta: {}, matched: [] },
    tree: { components: [{ id: "p", component: Page, ...(key === undefined ? {} : { key }) }] },
    payload: { data: {} },
    head: {},
    app: {},
    baseURL: "/",
    root: container,
  }) as unknown as Context

await mount(context("a"))
await settle()
const counts = [mounted]
for (const key of ["a", "b", undefined, undefined]) {
  await update(context(key))
  await settle()
  counts.push(mounted)
}
console.log(JSON.stringify(counts))
