// Run by runtime-hook.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build; prints JSON.
export {}
Object.assign(globalThis, {
  window: {},
  document: { visibilityState: "visible", addEventListener() {}, removeEventListener() {} },
})

const { createComponent, createRoot } = await import("solid-js")
const { mounted } = await import("./mount.ts")
const { AppContext } = await import("../context.ts")
const { onAppReady, useRuntimeHook } = await import("../index.ts")
const { createAppContext, createHead, createState } = await import("hamur/adapter")
type AppState = import("../context.ts").AppState

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const errors: string[] = []
console.error = (value: unknown) => void errors.push(value instanceof Error ? value.message : String(value))

const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
const route = { name: "index" } as never
const order: string[] = []
let ready = 0
const dispose = createRoot((dispose) => {
  mounted(
    createComponent(AppContext, {
      value: () => ({ app }) as unknown as AppState,
      get children() {
        useRuntimeHook("page:data", (ctx) => void order.push("data " + JSON.stringify(ctx.data.index?.post)))
        useRuntimeHook("page:finish", () => void order.push("finish"))
        onAppReady(() => void ready++)
        onAppReady(() => {
          throw new Error("boom")
        })
        return undefined
      },
    }),
  )
  return dispose
})
await wait(20)
const readyBefore = ready
await app.hooks.callHook("app:mounted", app)
await app.hooks.callHook("app:mounted", app)
await wait(30)
await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 1 } } } })
await app.hooks.callHook("page:finish", route)
const whileMounted = [...order]
dispose()
await wait(20)
await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 2 } } } })
await app.hooks.callHook("page:finish", route)
console.log(JSON.stringify({ readyBefore, ready, whileMounted, order, errors }))
