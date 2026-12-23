// Run by runtime-hook.test.ts in its own process: React's client renders into a stub container, which needs a `window`; prints JSON.
export {}
const noop = () => {}
Object.assign(globalThis, {
  window: { event: undefined, HTMLIFrameElement: class {}, document: { activeElement: null, body: null } },
  document: { visibilityState: "visible", addEventListener: noop, removeEventListener: noop },
})

const { createElement, Fragment } = await import("react")
const { createRoot } = await import("react-dom/client")
const { AppContextContext } = await import("../context.ts")
const { onAppReady, useRuntimeHook } = await import("../index.ts")
const { createAppContext, createHead, createState } = await import("hamur/adapter")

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
const errors: string[] = []
console.error = (value: unknown) => void errors.push(value instanceof Error ? value.message : String(value))

const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
const route = { name: "index" } as never
const order: string[] = []
let ready = 0
function Probe() {
  useRuntimeHook("page:data", (ctx) => void order.push("data " + JSON.stringify(ctx.data.index?.post)))
  useRuntimeHook("page:finish", () => void order.push("finish"))
  onAppReady(() => void ready++)
  return null
}
function Thrower() {
  onAppReady(() => {
    throw new Error("boom")
  })
  return null
}
const root = createRoot(container as never)
root.render(
  createElement(
    AppContextContext.Provider,
    { value: app },
    createElement(Fragment, null, createElement(Probe), createElement(Thrower)),
  ),
)
await wait(20)
const readyBefore = ready
await app.hooks.callHook("app:mounted", app)
await app.hooks.callHook("app:mounted", app)
await wait(30)
await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 1 } } } })
await app.hooks.callHook("page:finish", route)
const whileMounted = [...order]
root.unmount()
await wait(20)
await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 2 } } } })
await app.hooks.callHook("page:finish", route)
console.log(JSON.stringify({ readyBefore, ready, whileMounted, order, errors }))
