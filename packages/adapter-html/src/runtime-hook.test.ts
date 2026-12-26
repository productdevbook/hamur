import { afterEach, expect, spyOn, test } from "bun:test"
import { setNavigationHookTarget } from "../../hamur/src/app/navigation.ts"
import { createAppContext, createHead, createState } from "hamur/adapter"
import { renderTree, RERUN_STATE_KEY } from "./context.ts"
import { onAppReady, useRuntimeHook } from "./index.ts"

const g = globalThis as Record<string, unknown>
const route = {
  name: "index",
  path: "/",
  fullPath: "/",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
}
const makeApp = () => createAppContext({ state: createState(), config: { public: {} }, head: createHead() })

function paint(app: ReturnType<typeof makeApp>, component: () => string, scoped?: Array<() => void>): string {
  const ctx = {
    route,
    tree: { components: [{ id: "index", component }] },
    app,
    head: {},
    href: (to: string) => to,
  } as never
  return renderTree(ctx, undefined, false, scoped ? ({ scoped } as never) : undefined)
}

afterEach(() => {
  delete g.window
})

test("on the server onAppReady does nothing", async () => {
  const app = makeApp()
  let ran = 0
  paint(app, () => (onAppReady(() => void ran++), "page"))
  expect(app.state.get(RERUN_STATE_KEY)).toBe(true)
  await app.hooks.callHook("app:mounted", app)
  await Bun.sleep(10)
  expect(ran).toBe(0)
})

test("a page's hooks are removed before the next paint, page:data comes before page:finish, onAppReady fires once after app:mounted and a throw is logged", async () => {
  g.window = {}
  const errors = spyOn(console, "error").mockImplementation(() => {})
  try {
    const app = makeApp()
    const order: string[] = []
    let ready = 0
    let scoped: Array<() => void> = []
    const page = () => {
      useRuntimeHook("page:data", (ctx) => void order.push("data " + JSON.stringify(ctx.data.index?.post)))
      useRuntimeHook("page:finish", () => void order.push("finish"))
      onAppReady(() => void ready++)
      onAppReady(() => {
        throw new Error("boom")
      })
      return "page"
    }
    paint(app, page, scoped)
    await Bun.sleep(10)
    expect(ready).toBe(0)
    await app.hooks.callHook("app:mounted", app)
    await app.hooks.callHook("app:mounted", app)
    await Bun.sleep(10)
    expect(ready).toBe(1)
    for (const remove of scoped) remove()
    scoped = []
    paint(app, page, scoped)
    await Bun.sleep(10)
    expect(ready).toBe(1)
    expect(errors.mock.calls.map(([error]) => (error as Error).message)).toEqual(["boom"])
    await app.hooks.callHook("page:data", { route: route as never, data: { index: { post: { id: 1 } } } })
    await app.hooks.callHook("page:finish", route as never)
    expect(order).toEqual(['data {"id":1}', "finish"])
    for (const remove of scoped) remove()
    await app.hooks.callHook("page:data", { route: route as never, data: { index: { post: { id: 2 } } } })
    await app.hooks.callHook("page:finish", route as never)
    expect(order).toEqual(['data {"id":1}', "finish"])
  } finally {
    errors.mockRestore()
  }
})

test("onAppReady calls with identical source both run once per page visit, a repaint runs neither again, a navigation to the same page with other params runs both again", async () => {
  g.window = {}
  let navigate!: () => void
  setNavigationHookTarget({
    onBeforeNavigate: () => () => {},
    onNavigate: (fn) => ((navigate = fn as never), () => {}),
    onAfterNavigate: () => () => {},
  })
  try {
    const app = makeApp()
    await app.hooks.callHook("app:mounted", app)
    let ran = 0
    const page = () => {
      onAppReady(() => void ran++)
      onAppReady(() => void ran++)
      return "page"
    }
    paint(app, page, [])
    await Bun.sleep(10)
    expect(ran).toBe(2)
    paint(app, page, [])
    await Bun.sleep(10)
    expect(ran).toBe(2)
    navigate()
    paint(app, page, [])
    await Bun.sleep(10)
    expect(ran).toBe(4)
  } finally {
    setNavigationHookTarget(undefined)
  }
})
