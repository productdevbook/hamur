import { expect, test } from "bun:test"
import { createAppContext } from "../app/app.ts"
import { createHead } from "../app/head.ts"
import { createState } from "../app/state.ts"
import { setAdapterInstance } from "./index.ts"
import { markBrowserApp } from "./instance.ts"

const appContext = () => createAppContext({ state: createState(), config: { public: {} }, head: createHead() })

test("setAdapterInstance sets app.adapter and calls app:adapter once per app context and instance", async () => {
  const app = appContext()
  const calls: unknown[][] = []
  app.hooks.hook("app:adapter", (instance, context) => void calls.push([instance, context]))
  const first = { name: "first" }
  await setAdapterInstance(app, first)
  expect(app.adapter).toBe(first)
  await setAdapterInstance(app, first)
  await setAdapterInstance(app, null)
  expect(app.adapter).toBeNull()
  expect(calls).toEqual([[first, app]])
  const second = { name: "second" }
  await setAdapterInstance(app, second)
  expect(calls).toEqual([
    [first, app],
    [second, app],
  ])
  await setAdapterInstance(appContext(), null)
  expect(calls).toHaveLength(2)
})

test("an adapter passing null gets one call per app context", async () => {
  const app = appContext()
  let calls = 0
  app.hooks.hook("app:adapter", () => void calls++)
  await setAdapterInstance(app, null)
  await setAdapterInstance(app, null)
  expect(calls).toBe(1)
})

test("a failing app:adapter handler rejects, and the next call on that context does not run it again", async () => {
  const app = appContext()
  let runs = 0
  app.hooks.hook("app:adapter", () => {
    runs++
    throw new Error("hook failed")
  })
  await expect(setAdapterInstance(app, null)).rejects.toThrow("hook failed")
  await setAdapterInstance(app, null)
  expect(runs).toBe(1)
})

test("setAdapterInstance without an app context does nothing", async () => {
  await setAdapterInstance(undefined, null)
})

test("app:beforeMount runs once per client app after app:adapter, and never on a server app", async () => {
  const client = appContext()
  markBrowserApp(client)
  const calls: string[] = []
  client.hooks.hook("app:adapter", () => void calls.push("app:adapter"))
  client.hooks.hook("app:beforeMount", (app) => void calls.push(app === client ? "app:beforeMount" : "other"))
  await setAdapterInstance(client, { name: "first" })
  await setAdapterInstance(client, { name: "second" })
  await setAdapterInstance(client, null)
  expect(calls).toEqual(["app:adapter", "app:beforeMount", "app:adapter"])
  const server = appContext()
  let mounted = 0
  server.hooks.hook("app:beforeMount", () => void mounted++)
  await setAdapterInstance(server, null)
  expect(mounted).toBe(0)
})
