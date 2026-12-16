import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir } from "node:fs/promises"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { withUse } from "../../utils/config.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("kit-react")
})

afterAll(() => fixture.close())

const payload = (html: string) =>
  JSON.parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!)

test("a module page renders inside the module layout with the template's value", async () => {
  const response = await fixture.fetch("/from-module")
  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html).toContain('<main class="module-layout"><h1>Hello from the module</h1></main>')
})

test("the module's app plugin and global route middleware run, and its runtime config reaches the payload", async () => {
  const data = payload(await fixture.html("/"))
  expect(data.state).toEqual({ appPlugin: "MODULE_APP_PLUGIN", routeMiddleware: "MODULE_ROUTE_MIDDLEWARE" })
  expect(data.config.public).toEqual({ theme: "app", helloMark: "CONFIG_KEY_MARK", fromModule: "MODULE_PUBLIC_CONFIG" })
})

test("module server handlers answer per method, after the module server middleware, with the server plugin's header", async () => {
  const get = await fixture.fetch("/api/module")
  expect(get.headers.get("x-module-plugin")).toBe("1")
  expect(await get.json()).toEqual({ greeting: "Hello from the module", middleware: "MODULE_SERVER_MIDDLEWARE" })
  expect(await (await fixture.fetch("/api/module", { method: "POST" })).json()).toEqual({ posted: true })
})

test("write and type templates are written to .hamur", async () => {
  expect(await Bun.file(`${fixture.root}/.hamur/hello-greeting`).text()).toBe(
    `export default "Hello from the module";\n`,
  )
  expect(await Bun.file(`${fixture.root}/.hamur/types/hello.d.ts`).text()).toBe(
    `declare const helloMark: "CONFIG_KEY_MARK";\n`,
  )
  expect(await Bun.file(`${fixture.root}/.hamur/types/hamur.d.ts`).text()).toContain(
    `/// <reference path="./hello.d.ts" />\n`,
  )
})

test("setGlobalHead puts the module's tags in every page and the app's title wins", async () => {
  const html = await fixture.html("/")
  expect(html).toContain("<title>App title</title>")
  expect(html).not.toContain("Module title")
  expect(html).toContain("globalThis.__c913 = 1;")
})

test("the inline head script carries the request's nonce under server.csp mode nonce", async () => {
  const nonced = await buildFixture("kit-react", { config: { server: { csp: { mode: "nonce" } } } })
  try {
    const response = await nonced.fetch("/", { headers: { accept: "text/html" } })
    const nonce = response.headers.get("content-security-policy")!.match(/'nonce-([^']+)'/)![1]!
    expect(await response.text()).toContain(`<script nonce="${nonce}" data-hamur-head>globalThis.__c913 = 1;</script>`)
  } finally {
    await nonced.close()
  }
}, 120_000)

test("useRuntimeConfig().public has the app's key and the module's updateRuntimeConfig patch", async () => {
  expect(await fixture.html("/config")).toContain("<p>app|MODULE_PUBLIC_CONFIG</p>")
})

test("a server template is imported by server code", async () => {
  expect(await fixture.json("/api/secret")).toEqual({ secret: "SERVER_TEMPLATE_VALUE" })
})

test("a client file importing a server template fails the build", async () => {
  const prepare = async (root: string) => {
    await Bun.write(
      `${root}/app/pages/leak.tsx`,
      'import secret from "#hamur/server-secret";\n\nexport default function Leak() {\n  return <p>{secret}</p>;\n}\n',
    )
  }
  await expect(buildFixture("kit-react", { prepare })).rejects.toThrow(
    "HAMUR_E1375 #hamur/server-secret is a server template; import it from server code only (app/pages/leak.tsx)",
  )
}, 120_000)

const SINK_MODULE = [
  'import { addServer, createResolver, defineModule, setLogSink, useLogger } from "hamur/kit";',
  "",
  "export default defineModule({",
  '  meta: { name: "logs" },',
  '  hooks: { "build:before": () => useLogger("c921").info("c921 build record") },',
  "  setup() {",
  "    const r = createResolver(import.meta.url);",
  '    setLogSink(r.resolve("./sink.ts"));',
  '    addServer(r.resolve("./door.ts"));',
  "  },",
  "});",
  "",
].join("\n")

const SINK_FILE = [
  'import { defineLogSink } from "hamur/server";',
  "",
  "export default defineLogSink(({ level, format, defaultSink }) => {",
  "  const store = globalThis as unknown as { __c921Records?: unknown[]; __c921Options?: unknown[] };",
  "  const records = (store.__c921Records ??= []);",
  "  (store.__c921Options ??= []).push({ level, format, hasDefault: defaultSink !== undefined });",
  "  return { write: (record) => void records.push(record) };",
  "});",
  "",
].join("\n")

const SINK_HANDLER = [
  'import { defineHandler } from "hamur/server";',
  "",
  'export const getLog = defineHandler({ route: "/api/c921-log", method: "GET", handler: (_, { event }) => { event.log.info("c921 route", { password: "hunter2", note: "ok" }); return { ok: true }; } });',
  "",
].join("\n")

const SINK_DOOR = [
  'import { defineServer } from "hamur/server";',
  "",
  'export { getLog } from "./log-route.ts";',
  "",
  "export default defineServer({});",
  "",
].join("\n")

const prepareSink = async (root: string) => {
  await mkdir(`${root}/modules/logs`, { recursive: true })
  await Bun.write(`${root}/modules/logs/module.ts`, SINK_MODULE)
  await Bun.write(`${root}/modules/logs/sink.ts`, SINK_FILE)
  await Bun.write(`${root}/modules/logs/log-route.ts`, SINK_HANDLER)
  await Bun.write(`${root}/modules/logs/door.ts`, SINK_DOOR)
  const config = await Bun.file(`${root}/hamur.config.ts`).text()
  await Bun.write(
    `${root}/hamur.config.ts`,
    `import logs from "./modules/logs/module.ts";\n${withUse(config, "logs()")}`,
  )
}

type Store = {
  __c921Records?: Array<{ msg: string; bindings: Record<string, unknown>; fields?: Record<string, unknown> }>
  __c921Options?: Array<Record<string, unknown>>
}

test("a log sink gets the build logger's records and the request log of GET / on the built bun preset", async () => {
  const store = globalThis as unknown as Store
  store.__c921Records = []
  store.__c921Options = []
  const logged = await buildFixture("kit-react", {
    preset: "bun",
    config: { server: { requestLog: true } },
    prepare: prepareSink,
  })
  try {
    const records = store.__c921Records!
    expect(records.some((record) => record.msg === "c921 build record" && record.bindings.name === "c921")).toBe(true)
    expect(store.__c921Options![0]).toMatchObject({ hasDefault: true })
    records.length = 0
    expect((await logged.fetch("/", { headers: { accept: "text/html" } })).status).toBe(200)
    const request = records.find((record) => record.msg.startsWith("GET / 200 "))
    expect(request?.fields).toMatchObject({ method: "GET", path: "/", status: 200 })
    await logged.fetch("/api/c921-log")
    expect(records.find((record) => record.msg === "c921 route")?.fields).toEqual({
      password: "[redacted]",
      note: "ok",
    })
  } finally {
    await logged.close()
    delete store.__c921Records
    delete store.__c921Options
  }
}, 120_000)

test("with logFormat false the server's factory gets no default sink", async () => {
  const store = globalThis as unknown as Store
  store.__c921Records = []
  store.__c921Options = []
  const quiet = await buildFixture("kit-react", {
    preset: "bun",
    config: { server: { logFormat: false, requestLog: true } },
    prepare: prepareSink,
  })
  try {
    expect(store.__c921Options!.at(-1)).toMatchObject({ format: false, hasDefault: false })
    store.__c921Records!.length = 0
    await quiet.fetch("/", { headers: { accept: "text/html" } })
    expect(store.__c921Records!.some((record) => record.msg.startsWith("GET / 200 "))).toBe(true)
  } finally {
    await quiet.close()
    delete store.__c921Records
    delete store.__c921Options
  }
}, 120_000)
