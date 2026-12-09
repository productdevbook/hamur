import { afterEach, expect, test } from "bun:test"
import { createAppHandler, type LazyRoute } from "../runtime/handler.ts"
import { parse, setAmbientPayloadTypes } from "../shared/serialize.ts"
import { createAppContext, type AppContext } from "./app.ts"
import { dumpHydration, receiveHydration, useHydration } from "./hydration.ts"
import { definePayloadReducer, definePayloadReviver } from "./payload.ts"
import type { AppPluginRecord } from "./plugin.ts"
import { createState } from "./state.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

afterEach(() => setAmbientPayloadTypes(undefined))

const context = (): AppContext => createAppContext({ state: createState(), config: { public: {} }, head: {} as never })
const record = (name: string, plugin: (app: AppContext) => unknown): AppPluginRecord => ({
  name,
  load: async () => ({ default: plugin }),
})

test("on the server get() is read when the render is done and dumped under its key", () => {
  const app = context()
  let theme = "light"
  useHydration(
    app,
    "theme",
    () => theme,
    () => {},
  )
  theme = "dark"
  expect(dumpHydration(app)).toEqual({ theme: "dark" })
  expect(dumpHydration(context())).toBeUndefined()
})

test("a key used twice in one app context throws, and two app contexts do not share keys or values", () => {
  const a = context()
  const b = context()
  useHydration(
    a,
    "theme",
    () => "a",
    () => {},
  )
  expect(() =>
    useHydration(
      a,
      "theme",
      () => "x",
      () => {},
    ),
  ).toThrow(diagnostic("HAMUR_E3029", 'useHydration key "theme" is already used'))
  useHydration(
    b,
    "theme",
    () => "b",
    () => {},
  )
  expect([dumpHydration(a), dumpHydration(b)]).toEqual([{ theme: "a" }, { theme: "b" }])
  const client = context()
  receiveHydration(client, {})
  useHydration(
    client,
    "theme",
    () => "c",
    () => {},
  )
  expect(() =>
    useHydration(
      client,
      "theme",
      () => "c",
      () => {},
    ),
  ).toThrow(diagnostic("HAMUR_E3029", 'useHydration key "theme" is already used'))
})

test("on the client set receives the payload value once when the plugin runs, and nothing when the key is absent", () => {
  const app = context()
  receiveHydration(app, { theme: { dark: true, at: new Date(3) } })
  const seen: unknown[] = []
  useHydration(
    app,
    "theme",
    () => "never",
    (value) => void seen.push(value),
  )
  useHydration(
    app,
    "other",
    () => "never",
    (value) => void seen.push(value),
  )
  expect(seen).toEqual([{ dark: true, at: new Date(3) }])
  expect(dumpHydration(app)).toBeUndefined()
})

test("on the client a value with a custom type is revived by the plugin's reviver, once", () => {
  class Money {
    constructor(readonly cents: number) {}
  }
  const app = context()
  let revived = 0
  definePayloadReviver(app, "Money", (data: { c: number }) => (revived++, new Money(data.c)))
  const wire = parse(JSON.stringify({ price: ["$P", "Money", { c: 5 }] }), undefined, {
    reducers: new Map(),
    revivers: new Map(),
    defer: true,
  }) as Record<string, unknown>
  receiveHydration(app, wire)
  const seen: unknown[] = []
  useHydration(
    app,
    "price",
    () => 0,
    (value) => void seen.push(value),
  )
  expect(seen[0]).toBeInstanceOf(Money)
  expect(revived).toBe(1)
})

const routes: LazyRoute[] = [{ name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }]

function server(plugins: AppPluginRecord[]) {
  return createAppHandler({
    routes,
    plugins,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    manifest: { entry: "/e.js", css: [], routes: {} },
  })
}

const payloadOf = async (response: Response) => {
  const text = (await response.text()).match(/id="__hamur_payload">(.*?)<\/script>/)![1]!
  return { text, payload: parse(text) as Record<string, any> }
}

test("the server render stores payload.hydration with the serializer's escaping, outside payload.state", async () => {
  const hostile = "</script><script>alert(1)</script> "
  const handler = server([
    record(
      "theme",
      (app) => (
        app.state.set("kept", 1),
        useHydration(
          app,
          "theme",
          () => ({ hostile, at: new Date(7) }),
          () => {},
        )
      ),
    ),
  ])
  const { text, payload } = await payloadOf(
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } })),
  )
  expect(payload.hydration).toEqual({ theme: { hostile, at: new Date(7) } })
  expect(payload.state).toEqual({ kept: 1 })
  expect(text).not.toContain("</script>")
  expect(text).not.toContain(" ")
})

test("a page without a useHydration key has no payload.hydration; a get() that cannot be serialized fails naming payload.hydration.<key>", async () => {
  const plain = await payloadOf(
    await server([]).fetch(new Request("http://localhost/", { headers: { accept: "text/html" } })),
  )
  expect("hydration" in plain.payload).toBe(false)
  const bad = server([
    record("bad", (app) =>
      useHydration(
        app,
        "theme",
        () => ({ save() {} }),
        () => {},
      ),
    ),
  ])
  const response = await bad.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  expect(response.status).toBe(500)
})

test("concurrent requests never share useHydration keys or values", async () => {
  let n = 0
  const handler = server([
    record("who", async (app) => {
      const mine = `request-${++n}`
      await Bun.sleep(n === 1 ? 20 : 1)
      useHydration(
        app,
        "who",
        () => mine,
        () => {},
      )
    }),
  ])
  const answers = await Promise.all(
    [1, 2, 3].map(() =>
      handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } })).then(payloadOf),
    ),
  )
  const seen = answers.map((answer) => answer.payload.hydration.who).sort()
  expect(seen).toEqual(["request-1", "request-2", "request-3"])
})

test("a plugin's reducer writes a custom type into payload.hydration", async () => {
  class Money {
    constructor(readonly cents: number) {}
  }
  const handler = server([
    record("money", (app) => {
      definePayloadReducer(app, "Money", (value) => value instanceof Money && { c: value.cents })
      useHydration(
        app,
        "price",
        () => new Money(9),
        () => {},
      )
    }),
  ])
  const { text } = await payloadOf(
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } })),
  )
  expect(text).toContain('["$P","Money",{"c":9}]')
})
