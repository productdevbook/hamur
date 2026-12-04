// Run by index.test.ts in its own process: React's client renders into a stub container, which needs a `window`; prints JSON.
export {}
const noop = () => {}
Object.assign(globalThis, {
  window: { event: undefined, HTMLIFrameElement: class {}, document: { activeElement: null, body: null } },
})
const { use, useEffect } = await import("react")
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
const committed: string[] = []
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))
const page = (name: string, wait?: Promise<unknown>) => {
  function Page() {
    if (wait) use(wait)
    useEffect(() => void committed.push(name), [])
    return null
  }
  return Page
}
const context = (name: string, component: unknown) =>
  ({
    url: new URL(`http://localhost/${name}`),
    route: { name, path: `/${name}`, fullPath: `/${name}`, params: {}, query: {}, hash: "", meta: {}, matched: [] },
    tree: { components: [{ id: name, component }] },
    payload: { data: {} },
    head: {},
    app: {},
    baseURL: "/",
    root: container,
  }) as unknown as Context

let release = noop
const gate = new Promise<void>((resolve) => (release = resolve))
const never = new Promise(() => {})

await mount(context("home", page("home")))
await settle()

let resolved = false
const slow = update(context("slow", page("slow", gate))).then(() => (resolved = true))
await settle()
const whileSuspended = { resolved, committed: [...committed] }
release()
await slow
const afterCommit = [...committed]

let older = false
void update(context("stuck", page("stuck", never))).then(() => (older = true))
await settle()
await update(context("fast", page("fast")))
await settle()
console.log(JSON.stringify({ whileSuspended, afterCommit, superseded: { older, committed: [...committed] } }))
