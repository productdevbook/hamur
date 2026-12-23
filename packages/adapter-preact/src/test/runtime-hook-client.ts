// Run by runtime-hook.test.ts in its own process: the adapter reads `window` when it loads to tell the browser from the server; prints JSON.
export {}
const noop = () => {}
Object.assign(globalThis, {
  window: {},
  document: { visibilityState: "visible", addEventListener: noop, removeEventListener: noop },
})

const { h, render, Fragment } = await import("preact")
const { AppContextContext } = await import("../context.ts")
const { onAppReady, useRuntimeHook } = await import("../index.ts")
const { createAppContext, createHead, createState } = await import("hamur/adapter")

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const container = {
  nodeType: 1,
  localName: "div",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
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
render(
  h(AppContextContext.Provider, { value: app }, h(Fragment, null, h(Probe, null), h(Thrower, null))),
  container as never,
)
await wait(150)
const readyBefore = ready
await app.hooks.callHook("app:mounted", app)
await app.hooks.callHook("app:mounted", app)
await wait(150)
await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 1 } } } })
await app.hooks.callHook("page:finish", route)
const whileMounted = [...order]
render(null, container as never)
await wait(150)
await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 2 } } } })
await app.hooks.callHook("page:finish", route)
console.log(JSON.stringify({ readyBefore, ready, whileMounted, order, errors }))
