import { afterEach, expect, spyOn, test } from "bun:test"
import { createAppContext } from "./app.ts"
import { createHead } from "./head.ts"
import { createState } from "./state.ts"
import { whenAppReady } from "../adapter/index.ts"

const g = globalThis as Record<string, unknown>

afterEach(() => {
  delete g.window
  delete g.requestIdleCallback
})

const makeApp = () => createAppContext({ state: createState(), config: { public: {} }, head: createHead() })

test("whenAppReady runs once in an idle callback after app:mounted with timeout 2000, and at the next idle when already mounted", async () => {
  g.window = {}
  const timeouts: unknown[] = []
  g.requestIdleCallback = (fn: () => void, options: unknown) => void (timeouts.push(options), queueMicrotask(fn))
  const app = makeApp()
  const calls: string[] = []
  whenAppReady(app, () => void calls.push("first"))
  await Bun.sleep(0)
  expect(calls).toEqual([])
  await app.hooks.callHook("app:mounted", app)
  await app.hooks.callHook("app:mounted", app)
  await Bun.sleep(0)
  expect(calls).toEqual(["first"])
  expect(timeouts).toEqual([{ timeout: 2000 }])
  whenAppReady(app, () => void calls.push("late"))
  await Bun.sleep(0)
  expect(calls).toEqual(["first", "late"])
})

test("whenAppReady falls back to setTimeout, does nothing on the server, and logs a throw and a rejection", async () => {
  const errors = spyOn(console, "error").mockImplementation(() => {})
  try {
    const server = makeApp()
    let ran = 0
    whenAppReady(server, () => void ran++)
    await server.hooks.callHook("app:mounted", server)
    await Bun.sleep(5)
    expect(ran).toBe(0)

    g.window = {}
    const app = makeApp()
    await app.hooks.callHook("app:mounted", app)
    whenAppReady(app, () => {
      throw new Error("sync")
    })
    whenAppReady(app, async () => {
      throw new Error("async")
    })
    await Bun.sleep(10)
    expect(errors.mock.calls.map(([error]) => (error as Error).message)).toEqual(["sync", "async"])
  } finally {
    errors.mockRestore()
  }
})
