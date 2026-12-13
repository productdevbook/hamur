import { afterEach, beforeEach, expect, test } from "bun:test"
import { createHooks } from "../hooks/index.ts"
import { listenForWindowErrors, reportClientError, reportIslandError } from "./client-error.ts"
import { noteIslandCall } from "./island-run.ts"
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

/** An island element of `component` holding `nodes`. */
function islandElement(component: string, nodes: object[] = [{ server: true }]) {
  const fake = {
    childNodes: [...nodes],
    getAttribute: (name: string) => (name === "component" ? component : null),
    replaceChildren: (...next: object[]) => void (fake.childNodes = next),
  }
  return { el: fake as unknown as Element, children: () => fake.childNodes, put: fake.replaceChildren }
}

test("an island's failure calls app:error once with source island and its name, logs it, and writes its first nodes back", async () => {
  const { app, hooked, shown } = fakeApp()
  const infos: unknown[] = []
  app.hooks.hook("app:error", (_error, info) => void infos.push(info))
  const server = { server: true }
  const { el, children, put } = islandElement("#hamur-chunk/islands/vue/Like", [server])
  const unmounted: Element[] = []
  noteIslandCall(el, "hydrate", (target) => {
    unmounted.push(target)
    put()
  })
  put({ client: true })
  const thrown = new Error("like broke")
  reportIslandError(app, el, thrown, { render: true })
  reportIslandError(app, el, thrown, { render: true })
  reportIslandError(app, el, new Error("after"), { render: true })
  await Bun.sleep(0)
  expect(infos).toEqual([{ source: "island", island: "vue/Like" }])
  expect(hooked[0]!.cause).toBe(thrown)
  expect(shown).toEqual([])
  expect(logged).toHaveLength(1)
  expect((logged[0] as Error).message).toBe("Island vue/Like failed to hydrate")
  expect((logged[0] as Error).cause).toBe(thrown)
  expect(unmounted).toEqual([el])
  expect(children()).toHaveLength(1)
  expect(children()[0]).toBe(server)
})

test("the log names the island's last call, and an island of the page's own library by its file", async () => {
  const { app } = fakeApp()
  const counter = islandElement("#hamur-chunk/islands/Counter").el
  noteIslandCall(counter, "hydrate")
  noteIslandCall(counter, "update")
  reportIslandError(app, counter, new Error("update broke"), { render: true })
  const only = islandElement("#hamur-chunk/islands/svelte/Only", [])
  noteIslandCall(only.el, "mount")
  reportIslandError(app, only.el, new Error("mount broke"), { render: true })
  await Bun.sleep(0)
  expect(logged.map((error) => (error as Error).message)).toEqual([
    "Island Counter failed to update",
    "Island svelte/Only failed to mount",
  ])
  expect(only.children()).toEqual([])
})

test("a failed update writes back the nodes the element held just before that update, not its server HTML", async () => {
  const { app } = fakeApp()
  const server = { server: true }
  const { el, children, put } = islandElement("#hamur-chunk/islands/Counter", [server])
  noteIslandCall(el, "hydrate", () => put())
  const before = { rendered: 1 }
  put(before)
  noteIslandCall(el, "update")
  put({ rendered: 2 })
  reportIslandError(app, el, new Error("update broke"), { render: true })
  await Bun.sleep(0)
  expect(children()).toEqual([before])
})

test("an island error with render false only calls app:error, and the island stays", async () => {
  const { app, hooked } = fakeApp()
  const { el, children, put } = islandElement("#hamur-chunk/islands/Counter")
  const live = { live: true }
  noteIslandCall(el, "hydrate", () => put())
  put(live)
  reportIslandError(app, el, new Error("recoverable"), { render: false })
  await Bun.sleep(0)
  expect(hooked.map((error) => error.message)).toEqual(["recoverable"])
  expect(logged).toEqual([])
  expect(children()).toEqual([live])
  const thrown = new Error("later")
  reportIslandError(app, el, thrown, { render: true })
  await Bun.sleep(0)
  expect(hooked.map((error) => error.message)).toEqual(["recoverable", "later"])
  expect(logged).toHaveLength(1)
})

test("an island error app:error already heard fails the island without a second app:error", async () => {
  const { app, hooked } = fakeApp()
  const { el } = islandElement("#hamur-chunk/islands/angular/Card")
  const thrown = new Error("provider broke")
  reportIslandError(app, el, thrown, { render: false })
  reportIslandError(app, el, thrown, { render: true })
  await Bun.sleep(0)
  expect(hooked).toHaveLength(1)
  expect((logged[0] as Error).message).toBe("Island angular/Card failed to hydrate")
})

test("a fatal HamurError of an island shows the error page and writes nothing back", async () => {
  const { app, hooked, shown } = fakeApp()
  const { el, children, put } = islandElement("#hamur-chunk/islands/Counter")
  const live = { live: true }
  const unmounted: Element[] = []
  noteIslandCall(el, "hydrate", (target) => void unmounted.push(target))
  put(live)
  const thrown = createError({ status: 500, message: "fatal island", fatal: true })
  reportIslandError(app, el, thrown, { render: true })
  await Bun.sleep(0)
  expect(hooked).toEqual([thrown])
  expect(shown).toEqual([thrown])
  expect(logged).toEqual([])
  expect(unmounted).toEqual([])
  expect(children()).toEqual([live])
})

test("the window listener does not report an island's log line again", async () => {
  const handlers = new Map<string, (event: unknown) => void>()
  const original = globalThis.addEventListener
  ;(globalThis as { addEventListener: unknown }).addEventListener = (type: string, fn: (event: unknown) => void) =>
    void handlers.set(type, fn)
  try {
    const { app } = fakeApp()
    const sources: unknown[] = []
    app.hooks.hook("app:error", (_error, info) => void sources.push(info.source))
    listenForWindowErrors(app)
    g.reportError = (error) => {
      logged.push(error)
      handlers.get("error")!({ error, message: String(error) })
    }
    reportIslandError(app, islandElement("#hamur-chunk/islands/Counter").el, new Error("broke"), { render: true })
    await Bun.sleep(0)
    expect(sources).toEqual(["island"])
    expect(logged).toHaveLength(1)
  } finally {
    ;(globalThis as { addEventListener: unknown }).addEventListener = original
  }
})
