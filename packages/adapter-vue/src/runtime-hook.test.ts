import { afterEach, expect, spyOn, test } from "bun:test"
import { createRenderer, createSSRApp, defineComponent, h } from "vue"
import { renderToString } from "vue/server-renderer"
import { createAppContext, createHead, createState } from "hamur/adapter"
import { AppKey } from "./context.ts"
import { onAppReady, useRuntimeHook } from "./index.ts"

const g = globalThis as Record<string, unknown>
const nodes = {
  insert() {},
  remove() {},
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText() {},
  setElementText() {},
  parentNode: () => null,
  nextSibling: () => null,
  patchProp() {},
}
const makeApp = () => createAppContext({ state: createState(), config: { public: {} }, head: createHead() })

afterEach(() => {
  delete g.window
})

test("on the server onAppReady does nothing", async () => {
  const app = makeApp()
  let ran = 0
  const Page = defineComponent({
    setup() {
      onAppReady(() => void ran++)
      return () => h("p", "page")
    },
  })
  const vue = createSSRApp(Page)
  vue.provide(AppKey, app)
  await renderToString(vue)
  await app.hooks.callHook("app:mounted", app)
  await Bun.sleep(10)
  expect(ran).toBe(0)
})

test("a component's hooks stop with it, page:data comes before page:finish, onAppReady fires once after app:mounted and a throw is logged", async () => {
  g.window = {}
  const errors = spyOn(console, "error").mockImplementation(() => {})
  try {
    const app = makeApp()
    const route = { name: "index" } as never
    const order: string[] = []
    let ready = 0
    const Page = defineComponent({
      setup() {
        useRuntimeHook("page:data", (ctx) => void order.push("data " + JSON.stringify(ctx.data.index?.post)))
        useRuntimeHook("page:finish", () => void order.push("finish"))
        onAppReady(() => void ready++)
        onAppReady(() => {
          throw new Error("boom")
        })
        return () => null
      },
    })
    const vue = createRenderer(nodes as never).createApp(Page)
    vue.provide(AppKey, app)
    vue.mount({} as never)
    await Bun.sleep(10)
    expect(ready).toBe(0)
    await app.hooks.callHook("app:mounted", app)
    await app.hooks.callHook("app:mounted", app)
    await Bun.sleep(10)
    expect(ready).toBe(1)
    expect(errors.mock.calls.map(([error]) => (error as Error).message)).toEqual(["boom"])
    await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 1 } } } })
    await app.hooks.callHook("page:finish", route)
    expect(order).toEqual(['data {"id":1}', "finish"])
    vue.unmount()
    await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 2 } } } })
    await app.hooks.callHook("page:finish", route)
    expect(order).toEqual(['data {"id":1}', "finish"])
  } finally {
    errors.mockRestore()
  }
})
