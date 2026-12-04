// Run by index.test.ts in its own process: the adapter reads `window` when it loads to tell the browser from the server; prints JSON.
export {}
Object.assign(globalThis, { window: {} })
const { Component } = await import("preact")
const { mount, update } = await import("../runtime/client.ts")
type Context = Parameters<typeof update>[0]

const container = {
  nodeType: 1,
  localName: "div",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  firstChild: null,
  childNodes: [],
}
let mounted = 0
class Page extends Component {
  override componentDidMount() {
    mounted++
  }
  override render() {
    return null
  }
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
const counts = [mounted]
for (const key of ["a", "b", undefined, undefined]) {
  update(context(key))
  counts.push(mounted)
}
console.log(JSON.stringify(counts))
