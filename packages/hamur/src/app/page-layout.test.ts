import { beforeEach, describe, expect, test } from "bun:test"
import type { ResolvedRoute } from "../adapter/types.ts"
import { layoutOf } from "../adapter/segments.ts"
import { createAppContext } from "./app.ts"
import { runMiddleware, type Middleware, type MiddlewareContext, type MiddlewareRecord } from "./middleware.ts"
import { setLayoutTarget, setPageLayout, type LayoutChoice } from "./page-layout.ts"
import { createRouteContextValues } from "./route-context.ts"
import { layoutName, loadLayout, renderTree } from "./routes.ts"
import { createState } from "./state.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const appContext = () => createAppContext({ state: createState(), config: {} as never, head: {} as never })
const routeTo = (meta: ResolvedRoute["meta"] = {}): ResolvedRoute => ({
  name: "x",
  path: "/x",
  fullPath: "/x",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta,
  matched: [],
})
const record = (fn: Middleware): MiddlewareRecord => ({ name: "m", load: async () => ({ default: fn }) })
const layouts = { default: async () => ({ default: "D" }), guest: async () => ({ default: "G" }) }

beforeEach(() => setLayoutTarget(undefined))

describe("setPageLayout", () => {
  test("in route middleware it sets meta.layout of the navigation, over the page's meta.layout", async () => {
    const app = appContext()
    const to = routeTo({ layout: "default" })
    await runMiddleware(
      [record((_to, _from, ctx) => setPageLayout("guest", ctx, { props: { collapsed: true } }))],
      [],
      to,
      undefined,
      { state: app.state, app, context: createRouteContextValues() },
    )
    expect(to.meta.layout).toEqual({ name: "guest", props: { collapsed: true } })
    expect(layoutName(to.meta, layouts)).toBe("guest")
    expect(await loadLayout(to.meta, layouts)).toEqual({ name: "guest", component: "G", props: { collapsed: true } })
  })

  test("a middleware run without a call leaves meta.layout, and false renders no layout", async () => {
    const app = appContext()
    const kept = routeTo({ layout: "guest" })
    await runMiddleware([record(() => {})], [], kept, undefined, {
      state: app.state,
      app,
      context: createRouteContextValues(),
    })
    expect(kept.meta.layout).toBe("guest")
    const bare = routeTo()
    await runMiddleware([record((_to, _from, ctx) => setPageLayout(false, ctx))], [], bare, undefined, {
      state: app.state,
      app,
      context: createRouteContextValues(),
    })
    expect(layoutName(bare.meta, layouts)).toBeUndefined()
  })

  test("on the server it needs app, and after the middleware it changes nothing", async () => {
    expect(() => setPageLayout("guest")).toThrow(
      diagnostic("HAMUR_E3019", "setPageLayout() needs { app } on the server; in route middleware pass ctx"),
    )
    const app = appContext()
    const to = routeTo()
    await runMiddleware([record(() => {})], [], to, undefined, {
      state: app.state,
      app,
      context: createRouteContextValues(),
    })
    setPageLayout("guest", { app })
    expect(to.meta.layout).toBeUndefined()
  })

  test("in the browser it takes the registered app and hands a call outside middleware to the navigator", async () => {
    const app = appContext()
    const shown: LayoutChoice[] = []
    setLayoutTarget({ app, show: (choice) => void shown.push(choice) })
    setPageLayout("guest", { props: { collapsed: false } })
    expect(shown).toEqual([{ name: "guest", props: { collapsed: false } }])
    const to = routeTo()
    await runMiddleware([record(() => setPageLayout("guest"))], [], to, undefined, {
      state: app.state,
      app,
      context: createRouteContextValues(),
    })
    expect(to.meta.layout).toEqual({ name: "guest", props: {} })
    expect(shown).toHaveLength(1)
  })

  test("a run that outlives a later one keeps its own call, and no middleware call reaches the navigator's repaint", async () => {
    const app = appContext()
    const shown: LayoutChoice[] = []
    setLayoutTarget({ app, show: (choice) => void shown.push(choice) })
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    const slow = routeTo()
    const running = runMiddleware(
      [
        record(async () => {
          await held
          setPageLayout("guest", { props: { from: "slow" }, app })
        }),
      ],
      [],
      slow,
      undefined,
      { state: app.state, app, context: createRouteContextValues() },
    )
    const fast = routeTo()
    await runMiddleware([record(() => {})], [], fast, undefined, {
      state: app.state,
      app,
      context: createRouteContextValues(),
    })
    release()
    await running
    expect(slow.meta.layout).toEqual({ name: "guest", props: { from: "slow" } })
    expect(fast.meta.layout).toBeUndefined()
    expect(shown).toEqual([])
  })

  test("{ app: ctx.app } in route middleware still sets the layout of its navigation", async () => {
    const app = appContext()
    const to = routeTo()
    await runMiddleware(
      [record((_to, _from, ctx) => setPageLayout("guest", { props: { old: true }, app: ctx.app }))],
      [],
      to,
      undefined,
      { state: app.state, app, context: createRouteContextValues() },
    )
    expect(to.meta.layout).toEqual({ name: "guest", props: { old: true } })
  })

  test("a superseded run's late call with its ctx stays in its own run, and the newer run renders its own layout", async () => {
    const app = appContext()
    const shown: LayoutChoice[] = []
    setLayoutTarget({ app, show: (choice) => void shown.push(choice) })
    const gates = new Map<string, () => void>()
    let bothHeld!: () => void
    const held = new Promise<void>((resolve) => (bothHeld = resolve))
    let called!: () => void
    const lateCall = new Promise<void>((resolve) => (called = resolve))
    const hold = record(async (to, _from, ctx) => {
      await new Promise<void>((resolve) => {
        gates.set(to.path, resolve)
        if (gates.size === 2) bothHeld()
      })
      if (to.path === "/a") {
        setPageLayout("guest", ctx, { props: { from: "a" } })
        called()
      }
    })
    const a = { ...routeTo(), path: "/a" }
    const b = { ...routeTo(), path: "/b" }
    const runA = runMiddleware([hold], [], a, undefined, { state: app.state, app, context: createRouteContextValues() })
    const runB = runMiddleware([hold], [], b, undefined, { state: app.state, app, context: createRouteContextValues() })
    await held
    gates.get("/a")!()
    await lateCall
    gates.get("/b")!()
    await Promise.all([runA, runB])
    expect(b.meta.layout).toBeUndefined()
    expect(a.meta.layout).toEqual({ name: "guest", props: { from: "a" } })
    expect(shown).toEqual([])
  })

  test("a call with a ctx whose run has ended repaints nothing and writes into no later run", async () => {
    const app = appContext()
    const shown: LayoutChoice[] = []
    setLayoutTarget({ app, show: (choice) => void shown.push(choice) })
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    let called!: () => void
    const lateCall = new Promise<void>((resolve) => (called = resolve))
    const first = routeTo()
    await runMiddleware(
      [
        record((_to, _from, ctx) => {
          void held.then(() => {
            setPageLayout("guest", ctx)
            called()
          })
        }),
      ],
      [],
      first,
      undefined,
      { state: app.state, app, context: createRouteContextValues() },
    )
    release()
    await lateCall
    expect(first.meta.layout).toBeUndefined()
    expect(shown).toEqual([])

    let releaseOpen!: () => void
    const open = new Promise<void>((resolve) => (releaseOpen = resolve))
    let reached!: () => void
    const inRun = new Promise<void>((resolve) => (reached = resolve))
    let staleCtx!: MiddlewareContext
    const stale = routeTo()
    await runMiddleware([record((_to, _from, ctx) => void (staleCtx = ctx))], [], stale, undefined, {
      state: app.state,
      app,
      context: createRouteContextValues(),
    })
    const later = routeTo()
    const running = runMiddleware(
      [
        record(async () => {
          reached()
          await open
        }),
      ],
      [],
      later,
      undefined,
      { state: app.state, app, context: createRouteContextValues() },
    )
    await inRun
    setPageLayout("guest", staleCtx)
    releaseOpen()
    await running
    expect(later.meta.layout).toBeUndefined()
    expect(stale.meta.layout).toBeUndefined()
    expect(shown).toEqual([])
  })
})

test("meta.layout's object form names the layout and gives its entry the props, which layoutOf reads", async () => {
  const layout = await loadLayout({ layout: { name: "guest", props: { collapsed: true } } }, layouts)
  const tree = renderTree({ chain: [], params: {}, path: "/" }, [], layout)
  expect(tree.components).toEqual([{ id: "layout:guest", component: "G", props: { collapsed: true } }])
  expect(layoutOf(tree)).toEqual({ name: "guest", props: { collapsed: true } })
  expect(layoutOf(renderTree({ chain: [], params: {}, path: "/" }, [], await loadLayout({}, layouts)))).toEqual({
    name: "default",
    props: {},
  })
  expect(layoutOf({ components: [] })).toEqual({ name: false, props: {} })
  expect(() => layoutName({ layout: { name: "missing" } }, layouts)).toThrow('Unknown layout "missing"')
})
