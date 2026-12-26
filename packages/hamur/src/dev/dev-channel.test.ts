import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext } from "../build/context.ts"
import { kitState } from "../kit/context.ts"
import type { DevEventHandler } from "../kit/dev.ts"
import { addBuildLogSink } from "../log/index.ts"
import { devModes } from "./modes.ts"
import { createDevVirtual, type ReloadSocket } from "./virtual.ts"

const apps: FakeApp[] = []
const dirs: string[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function setup() {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const devDir = await mkdtemp(join(tmpdir(), "hamur-dev-channel-"))
  dirs.push(devDir)
  const hamur = await createContext({ rootDir: app.root, dev: true })
  const virtual = createDevVirtual(hamur, devDir)
  const socket = (bare = false) => {
    const sent: string[] = []
    const value: ReloadSocket = { data: { reload: "0", bare }, send: (text) => void sent.push(text) }
    return { value, sent }
  }
  return { hamur, virtual, devDir, socket }
}

test("a page that connects gets a JSON reload message, and a reload sends the new stamp", async () => {
  const { virtual, socket } = await setup()
  const page = socket()
  virtual.open(page.value)
  await virtual.reload()
  expect(page.sent.map((text) => JSON.parse(text))).toEqual([
    { type: "reload", stamp: "0" },
    { type: "reload", stamp: "1" },
  ])
})

test("a script-free page gets a reload without a stamp, and no custom message", async () => {
  const { virtual, socket } = await setup()
  const bare = socket(true)
  const page = socket()
  virtual.open(bare.value)
  virtual.open(page.value)
  virtual.reloadBare()
  virtual.broadcast('{"type":"custom","event":"a:b","data":1}')
  expect(bare.sent.map((text) => JSON.parse(text))).toEqual([{ type: "reload", stamp: "0" }, { type: "reload" }])
  expect(page.sent.at(-1)).toBe('{"type":"custom","event":"a:b","data":1}')
})

test("a page message reaches the handlers with a client that answers that page only", async () => {
  const { hamur, virtual, socket } = await setup()
  const page = socket()
  const other = socket()
  virtual.open(page.value)
  virtual.open(other.value)
  const seen: unknown[] = []
  kitState(hamur).devChannel.handlers.set(
    "content:ask",
    new Set<DevEventHandler>([(data, client) => (seen.push(data), client.send("content:answer", { ok: true }))]),
  )
  virtual.message(page.value, '{"type":"custom","event":"content:ask","data":{"q":1}}')
  await Bun.sleep(10)
  expect(seen).toEqual([{ q: 1 }])
  expect(page.sent.at(-1)).toBe('{"type":"custom","event":"content:answer","data":{"ok":true}}')
  expect(other.sent).toHaveLength(1)
})

test("text that does not parse, a reserved name and a message over 1 MiB are dropped, the last with its warning", async () => {
  const { hamur, virtual, socket } = await setup()
  const page = socket()
  let calls = 0
  kitState(hamur).devChannel.handlers.set("content:ask", new Set([() => void calls++]))
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  try {
    virtual.message(page.value, "not json")
    virtual.message(page.value, '{"type":"custom","event":"hamur:ask","data":1}')
    virtual.message(page.value, JSON.stringify({ type: "custom", event: "content:ask", data: "x".repeat(1024 * 1024) }))
    await Bun.sleep(10)
  } finally {
    remove()
  }
  expect(calls).toBe(0)
  expect(lines).toEqual(["a dev event over 1 MiB from a page was dropped (content:ask)"])
})

test("a devtools socket gets only what is sent to devtools: no reload stamp, no page message, and its own messages are ignored", async () => {
  const { hamur, virtual, socket } = await setup()
  const page = socket()
  const devtools = { sent: [] as string[], value: undefined as unknown as ReloadSocket }
  devtools.value = {
    data: { reload: null, bare: false, devtools: true },
    send: (text) => void devtools.sent.push(text),
  }
  virtual.open(page.value)
  virtual.open(devtools.value)
  await virtual.reload()
  virtual.reloadBare()
  virtual.broadcast('{"type":"custom","event":"a:b","data":1}')
  virtual.broadcast('{"type":"custom","event":"devtools:reload","data":{}}', "devtools")
  expect(devtools.sent).toEqual(['{"type":"custom","event":"devtools:reload","data":{}}'])
  expect(page.sent.at(-1)).toBe('{"type":"custom","event":"a:b","data":1}')
  let calls = 0
  kitState(hamur).devChannel.handlers.set("content:ask", new Set([() => void calls++]))
  virtual.message(devtools.value, '{"type":"custom","event":"content:ask","data":1}')
  await Bun.sleep(10)
  expect(calls).toBe(0)
  virtual.close(devtools.value)
  virtual.broadcast('{"type":"custom","event":"devtools:reload","data":{}}', "devtools")
  expect(devtools.sent).toHaveLength(1)
})

test("a console message of at most 64 KiB goes to onConsole, a larger one and one that does not parse do not", async () => {
  const { hamur, devDir, socket } = await setup()
  const seen: unknown[] = []
  const virtual = createDevVirtual(hamur, devDir, (message) => void seen.push(message))
  const page = socket()
  virtual.message(page.value, JSON.stringify({ type: "console", level: "warn", text: "x", stack: "" }))
  virtual.message(
    page.value,
    new TextEncoder().encode(JSON.stringify({ type: "console", level: "log", text: "y", stack: "" })),
  )
  virtual.message(
    page.value,
    JSON.stringify({ type: "console", level: "warn", text: "x".repeat(64 * 1024), stack: "" }),
  )
  virtual.message(page.value, '{"type":"console"')
  expect(seen).toEqual([
    { type: "console", level: "warn", text: "x", stack: "" },
    { type: "console", level: "log", text: "y", stack: "" },
  ])
})

async function clientEntryText(overrides: Record<string, unknown>): Promise<string> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const devDir = await mkdtemp(join(tmpdir(), "hamur-dev-console-"))
  dirs.push(devDir)
  const hamur = await createContext({ rootDir: app.root, dev: true, overrides: { devServer: overrides } })
  const virtual = createDevVirtual(hamur, devDir)
  await virtual.write()
  return Bun.file(join(virtual.dir, "client-entry.ts")).text()
}

test("the dev client entry installs the console forwarding with the mode and prints the [ssr] group after start", async () => {
  const text = await clientEntryText({})
  expect(text).toContain("installConsole(true,")
  expect(text).toContain(".then(() => printSsrLogs(getClientApp()?.hooks))")
  expect(await clientEntryText({ console: "error" })).toContain('installConsole("error",')
})

test("devServer.console false and devServer.ssrLogs false leave their code out of the client entry", async () => {
  const text = await clientEntryText({ console: false, ssrLogs: false })
  expect(text).not.toContain("installConsole")
  expect(text).not.toContain("printSsrLogs")
  expect(text).not.toContain("dev-console")
})

test("a client entry evaluated again reloads the page once while that reload is pending, and again after a beforeunload prompt", async () => {
  for (const overrides of [{}, { app: { scripts: false } }]) {
    const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
    apps.push(app)
    const devDir = await mkdtemp(join(tmpdir(), "hamur-dev-reload-"))
    dirs.push(devDir)
    const virtual = createDevVirtual(await createContext({ rootDir: app.root, dev: true, overrides }), devDir)
    await virtual.write()
    const text = await Bun.file(join(virtual.dir, "client-entry.ts")).text()
    const branch = text.slice(text.indexOf("if (state.started) {"), text.indexOf("} else {\n  state.started = true;"))
    const evaluate = new Function("state", "location", "addEventListener", "globalThis", `${branch}}`)
    const page = (unload: { defaultPrevented: boolean; returnValue: string }) => {
      const state = { started: true }
      const listeners: ((event: typeof unload) => void)[] = []
      let reloads = 0
      const location = {
        reload() {
          reloads++
          for (const listener of listeners.splice(0)) listener(unload)
        },
      }
      const listen = (_type: string, listener: (event: typeof unload) => void) => void listeners.push(listener)
      for (let update = 0; update < 2; update++) evaluate(state, location, listen, {})
      return reloads
    }
    expect(page({ defaultPrevented: false, returnValue: "" })).toBe(1)
    expect(page({ defaultPrevented: true, returnValue: "" })).toBe(2)
    expect(page({ defaultPrevented: false, returnValue: "Leave?" })).toBe(2)
  }
})

test("the client entry of app.scripts: false runs with nothing but what it imports", async () => {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const devDir = await mkdtemp(join(tmpdir(), "hamur-dev-scriptless-"))
  dirs.push(devDir)
  const overrides = { app: { scripts: false } }
  const virtual = createDevVirtual(await createContext({ rootDir: app.root, dev: true, overrides }), devDir)
  await virtual.write()
  const imported: string[] = []
  const body = (await Bun.file(join(virtual.dir, "client-entry.ts")).text())
    .replace(/^import (?:(?:\{ ([^}]*) \}|(\w+)) from )?"[^"]*";$/gm, (_line, named, single) => {
      imported.push(...(named?.split(", ") ?? []), ...(single ? [single] : []))
      return ""
    })
    .replaceAll("import.meta.hot", "undefined")
  let sockets = 0
  class Socket {
    constructor() {
      sockets++
    }
    addEventListener() {}
  }
  const run = new Function(...imported, "document", "location", "WebSocket", "addEventListener", "globalThis", body)
  run(
    ...imported.map(() => () => ({ flush() {}, status() {} })),
    { getElementById: () => null },
    { protocol: "http:", host: "localhost" },
    Socket,
    () => {},
    {},
  )
  expect(sockets).toBe(1)
})

test("a hydration message of at most 64 KiB goes to onHydration; none with devServer.hydrationMismatch false", async () => {
  const { hamur, devDir, socket } = await setup()
  const seen: unknown[] = []
  const virtual = createDevVirtual(hamur, devDir, undefined, (message) => void seen.push(message))
  const page = socket()
  const report = { type: "hydration", component: "Clock", path: "#__hamur > p", server: "<p>1</p>", client: "<p>2</p>" }
  virtual.message(page.value, JSON.stringify(report))
  virtual.message(page.value, JSON.stringify({ ...report, server: "x".repeat(64 * 1024) }))
  virtual.message(page.value, '{"type":"hydration"')
  expect(seen).toEqual([report])

  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const off = await createContext({
    rootDir: app.root,
    dev: true,
    overrides: { devServer: { hydrationMismatch: false } },
  })
  const dropped: unknown[] = []
  createDevVirtual(off, devDir, undefined, (message) => void dropped.push(message)).message(
    page.value,
    JSON.stringify(report),
  )
  expect(dropped).toEqual([])
})

test("the dev client entry installs the hydration report with its mode and the open-in-editor route, and leaves it out with false", async () => {
  expect(await clientEntryText({})).toContain('installHydrationReport("overlay", "/_hamur/open-in-editor",')
  expect(await clientEntryText({ hydrationMismatch: "console" })).toContain('installHydrationReport("console",')
  expect(await clientEntryText({ hydrationMismatch: false })).not.toContain("installHydrationReport")
})

test("status reaches every open page, script-free ones too", async () => {
  const { virtual, socket } = await setup()
  const bare = socket(true)
  const page = socket()
  virtual.open(bare.value)
  virtual.open(page.value)
  virtual.status("building")
  virtual.status("failed")
  expect(bare.sent.slice(1).map((text) => JSON.parse(text))).toEqual([
    { type: "status", state: "building" },
    { type: "status", state: "failed" },
  ])
  expect(page.sent.slice(1)).toEqual(bare.sent.slice(1))
})

test("the dev client entry installs the badge and handles status messages; devServer.indicator false leaves them out", async () => {
  const text = await clientEntryText({ indicator: { position: "bottom-right" } })
  expect(text).toContain("installIndicator")
  expect(text).toContain('position: "bottom-right"')
  expect(text).toContain('message?.type === "status"')
  const off = await clientEntryText({ indicator: false })
  expect(off).not.toContain("installIndicator")
  expect(off).not.toContain("__modes")
  expect(off).not.toContain('"status"')
})

test("the modes table names the route report's mode of each route, `cached swr 60` for a swr: 60 rule", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/blog/[slug].ts": `export default () => "post";`,
    "app/pages/about.ts": `export default () => "about";`,
    "app/pages/static.ts": `export default () => "static";`,
    "app/pages/island.ts": `export default () => "spa";`,
  })
  apps.push(app)
  const devDir = await mkdtemp(join(tmpdir(), "hamur-dev-modes-"))
  dirs.push(devDir)
  const hamur = await createContext({
    rootDir: app.root,
    dev: true,
    overrides: { routeRules: { "/blog/**": { swr: 60 }, "/static": { prerender: true }, "/island": { ssr: false } } },
  })
  const virtual = createDevVirtual(hamur, devDir)
  await virtual.write()
  const modes = Object.fromEntries(Object.entries(devModes(hamur)).map(([name, { mode }]) => [name, mode]))
  expect(modes).toMatchObject({ "blog-slug": "cached swr 60", about: "request", static: "prerendered", island: "spa" })
  expect(await Bun.file(join(virtual.dir, "__modes.ts")).text()).toContain(
    '"blog-slug":{"path":"/blog/:slug","mode":"cached swr 60"}',
  )
})
