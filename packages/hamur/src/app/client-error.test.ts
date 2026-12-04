import { afterEach, beforeEach, expect, test } from "bun:test"
import { createHooks } from "../hooks/index.ts"
import { listenForWindowErrors, reportClientError } from "./client-error.ts"
import { createError, type ErrorStore, type HamurError } from "./error.ts"
import type { AppHooks } from "./hooks.ts"

const g = globalThis as { reportError?: (error: unknown) => void }
const savedReportError = g.reportError
let logged: unknown[]

beforeEach(() => {
  logged = []
  g.reportError = (error) => logged.push(error)
})
afterEach(() => {
  g.reportError = savedReportError
})

function fakeApp() {
  const hooked: HamurError[] = []
  const shown: unknown[] = []
  const hooks = createHooks<AppHooks>()
  hooks.hook("app:error", (error) => void hooked.push(error))
  const error = { show: (value: unknown) => shown.push(value) } as unknown as ErrorStore
  return { app: { hooks, error }, hooked, shown }
}

test("a render failure calls app:error and shows the error page", async () => {
  const { app, hooked, shown } = fakeApp()
  const thrown = new Error("render broke")
  reportClientError(app, thrown, { render: true })
  await Promise.resolve()
  expect(hooked).toHaveLength(1)
  expect(hooked[0]!.status).toBe(500)
  expect(hooked[0]!.cause).toBe(thrown)
  expect(shown).toEqual([hooked[0]])
  expect(logged).toEqual([thrown])
})

test("a fatal HamurError outside rendering shows the error page", async () => {
  const { app, hooked, shown } = fakeApp()
  const thrown = createError({ status: 403, message: "nope", fatal: true })
  reportClientError(app, thrown, { render: false })
  await Promise.resolve()
  expect(hooked).toEqual([thrown])
  expect(shown).toEqual([thrown])
})

test("a non-fatal error outside rendering only calls app:error", async () => {
  const { app, hooked, shown } = fakeApp()
  reportClientError(app, createError({ status: 400, message: "soft" }), { render: false })
  reportClientError(app, new Error("click handler"), { render: false })
  await Promise.resolve()
  expect(hooked.map((error) => error.message)).toEqual(["soft", "click handler"])
  expect(shown).toEqual([])
})

test("a failing app:error hook is logged and does not stop the error page", async () => {
  const { app, shown } = fakeApp()
  app.hooks.hook("app:error", () => {
    throw new Error("hook broke")
  })
  const original = console.error
  const errors: unknown[] = []
  console.error = (error: unknown) => void errors.push(error)
  try {
    reportClientError(app, new Error("render broke"), { render: true })
    await Bun.sleep(0)
  } finally {
    console.error = original
  }
  expect(shown).toHaveLength(1)
  expect((errors[0] as Error).message).toBe("hook broke")
})

test("a render failure with a HamurError below 500 shows the error page without reportError", async () => {
  const { app, hooked, shown } = fakeApp()
  const consoleErrors: unknown[] = []
  const original = console.error
  console.error = (error: unknown) => void consoleErrors.push(error)
  try {
    const thrown = createError({ status: 404, message: "Nothing here" })
    reportClientError(app, thrown, { render: true })
    await Bun.sleep(0)
    expect(hooked).toEqual([thrown])
    expect(shown).toEqual([thrown])
    expect(logged).toEqual([])
    expect(consoleErrors).toEqual([])
  } finally {
    console.error = original
  }
})

test("a render failure with status 500 or a plain Error is still reported", () => {
  const { app } = fakeApp()
  const server = createError({ status: 500, message: "boom" })
  const plain = new Error("plain")
  reportClientError(app, server, { render: true })
  reportClientError(app, plain, { render: true })
  expect(logged).toEqual([server, plain])
})

test("each call site passes its source and a one-argument hook still runs", async () => {
  const { app } = fakeApp()
  const sources: unknown[] = []
  app.hooks.hook("app:error", (_error, info) => void sources.push(info.source))
  const oneArgument: unknown[] = []
  app.hooks.hook("app:error", ((error: HamurError) => void oneArgument.push(error.message)) as never)
  reportClientError(app, new Error("a"), { render: true })
  reportClientError(app, new Error("b"), { render: false })
  reportClientError(app, new Error("c"), { render: false, source: "plugin" })
  await Bun.sleep(0)
  expect(sources).toEqual(["render", "hook", "plugin"])
  expect(oneArgument).toEqual(["a", "b", "c"])
})

test("window error and unhandledrejection call app:error once, without preventing the default or showing the page", async () => {
  const handlers = new Map<string, (event: unknown) => void>()
  const original = globalThis.addEventListener
  ;(globalThis as { addEventListener: unknown }).addEventListener = (type: string, fn: (event: unknown) => void) =>
    void handlers.set(type, fn)
  try {
    const { app, shown } = fakeApp()
    const seen: Array<[string, string]> = []
    app.hooks.hook("app:error", (error, info) => void seen.push([info.source, error.message]))
    listenForWindowErrors(app)
    listenForWindowErrors(app)
    let prevented = false
    const thrown = new Error("from window")
    handlers.get("error")!({ error: thrown, message: "x", preventDefault: () => (prevented = true) })
    handlers.get("unhandledrejection")!({ reason: new Error("lost promise"), preventDefault: () => (prevented = true) })
    await Bun.sleep(0)
    expect(seen).toEqual([
      ["window", "from window"],
      ["rejection", "lost promise"],
    ])
    expect(prevented).toBe(false)
    expect(shown).toEqual([])
    reportClientError(app, thrown, { render: false })
    handlers.get("error")!({ error: thrown, message: "x" })
    await Bun.sleep(0)
    expect(seen).toHaveLength(3)
  } finally {
    ;(globalThis as { addEventListener: unknown }).addEventListener = original
  }
})
