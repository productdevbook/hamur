import { afterEach, expect, test } from "bun:test"
import type { ResolvedRoute } from "../adapter/types.ts"
import { createAppContext } from "./app.ts"
import { createAsyncData } from "./async-data.ts"
import { noteBlocked, setDevWarnings, watchSlow } from "./dev-warn.ts"
import { createHead } from "./head.ts"
import { runMiddleware, type MiddlewareContext, type MiddlewareRecord } from "./middleware.ts"
import { runAppPlugins } from "./plugin.ts"
import { createRouteContextValues } from "./route-context.ts"
import { createState } from "./state.ts"
import { createSlowWatch } from "../shared/dev-warnings.ts"

const warnings: string[] = []
const enable = (ms: number) => setDevWarnings({ slow: createSlowWatch(ms, (message) => warnings.push(message)) })

afterEach(() => {
  setDevWarnings(undefined)
  warnings.length = 0
})

test("without a sink a watched call runs as it is and nothing else happens", async () => {
  expect(watchSlow("middleware", "a", "/", () => 5)).toBe(5)
  noteBlocked({ path: "/", ms: 1, file: undefined })
  expect(warnings).toEqual([])
})

test("a plugin setup still running after the time logs once", async () => {
  enable(20)
  const app = createAppContext({ state: createState(), config: {} as never, head: createHead() })
  await runAppPlugins(
    [{ name: "session", load: async () => ({ default: async () => void (await Bun.sleep(90)) }) }],
    app,
  )
  expect(warnings).toEqual(["plugin session is still running after 0.02 s"])
})

test("a route middleware still running after the time logs once with the target path", async () => {
  enable(20)
  const to = {
    name: "x",
    path: "/x",
    fullPath: "/x",
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  } satisfies ResolvedRoute
  const state = createState()
  const ctx: MiddlewareContext = {
    state,
    app: createAppContext({ state, config: {} as never, head: {} as never }),
    context: createRouteContextValues(),
  }
  const slow: MiddlewareRecord = {
    name: "@acme/auth/src/guard.ts",
    load: async () => ({ default: async () => void (await Bun.sleep(90)) }),
  }
  async function auth() {
    await Bun.sleep(90)
  }
  await runMiddleware([slow], [{ meta: { middleware: [auth] } }], to, undefined, ctx)
  expect(warnings).toEqual([
    "middleware @acme/auth/src/guard.ts is still running after 0.02 s (/x)",
    "middleware auth is still running after 0.02 s (/x)",
  ])
})

test("an async-data handler still running after the time logs once with its key", async () => {
  enable(20)
  const store = createAsyncData({ ssr: true })
  store.fetch("user", async () => (await Bun.sleep(90), 1))
  store.fetch("quick", async () => 2)
  await store.settled()
  await Bun.sleep(30)
  expect(warnings).toEqual(["async data user is still running after 0.02 s"])
})
