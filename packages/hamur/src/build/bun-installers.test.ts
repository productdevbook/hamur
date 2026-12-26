import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { link } from "../../../../tests/utils/links.ts"
import type { HamurConfig } from "../config/types.ts"
import { addServer, defineModule } from "../kit/index.ts"
import { createContext, type HamurContext } from "./context.ts"
import { build } from "./build.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function appOf(files: Record<string, string>, overrides: HamurConfig = {}, dev = false) {
  const app = await createApp(files)
  apps.push(app)
  await link(join(import.meta.dir, "../../../adapter-html"), join(app.root, "node_modules/@hamur/adapter-html"))
  return createContext({ rootDir: app.root, overrides: { framework: "html", ...overrides }, dev })
}
const source = (app: HamurContext) => app.vfs.source("#hamur/server-entry", "server")
const route = { "GET /message": 'export default () => "ready";' }
const task = 'import { defineTask } from "hamur/server"; export default defineTask({run:()=>{globalThis.fired=true}});'

test("the Bun entry imports only the installers the server uses", async () => {
  const app = await appOf(route, { server: { compress: false, staticRoutesMax: 0 } })
  const text = await source(app)
  for (const name of ["bun-sockets", "bun-pubsub", "bun-cron", "encode", "static-routes"])
    expect(text).not.toContain(`/presets/${name}.ts`)
  expect(text).toContain("diskFiles(")
  const { server } = await build(app)
  for (const { inputs } of Object.values(server.metafile!.outputs))
    for (const [id, input] of Object.entries(inputs))
      if (id.endsWith("presets/node-bridge.ts") || id.endsWith("server/node-handler.ts"))
        expect(input.bytesInOutput).toBe(0)
  const entry = await import(join(app.options.outputDir, "server/index.mjs"))
  expect(entry.default.websocket).toBeDefined()
  expect(await (await entry.fetch(new Request("http://x/message"))).text()).toBe("ready")
  expect(await (await entry.fetch(new Request("http://x/_version.json"))).json()).toHaveProperty("buildId")
  const worker = await source(await appOf(route, { preset: "cloudflare" }))
  expect(worker).not.toContain("diskFiles(")
  const standalone = await source(await appOf(route, { preset: "bun-compile" }))
  expect(standalone).toContain("embeddedFile")
  expect(standalone).not.toContain("/presets/static-routes.ts")
  const dev = await source(await appOf(route, {}, true))
  expect(dev).toContain("/presets/bun-sockets.ts")
}, 30000)

test("native routes and dynamic compression are independent", async () => {
  const app = await appOf({
    ...route,
    "public/range.txt": "sample",
    "GET /large": 'export default () => "hello".repeat(1000);',
  })
  await build(app)
  const text = await source(app)
  expect(text).toContain("compressionSteps(compression)")
  expect(text).toContain("staticRoutes(")
  const served = await serveOutput(app.options.rootDir, "bun")
  try {
    const get = (path: string, headers: Record<string, string> = {}) =>
      fetch(served.origin + path, { headers, decompress: false })
    const answer = await get("/large", { "accept-encoding": "gzip" })
    expect(answer.headers.get("content-encoding")).toBe("gzip")
    expect(answer.headers.get("vary")).toContain("Accept-Encoding")
    const range = await get("/range.txt", { range: "bytes=1-3" })
    expect([range.status, await range.text()]).toEqual([206, "amp"])
    expect((await get(app.manifest.entry)).status).toBe(200)
  } finally {
    await served.stop()
  }
  const uncompressed = await appOf(route, { server: { compress: false } })
  await build(uncompressed)
  const plain = await source(uncompressed)
  expect(plain).toContain("staticRoutes(")
  expect(plain).not.toContain("/presets/encode.ts")
}, 30000)

test("a server with only synced state or JSON-RPC over a socket installs upgrades", async () => {
  expect(await source(await appOf(route, { server: { syncedState: true } }))).toContain("bunSockets(")
  const app = await appOf({
    "server/index.ts": 'export {rpc} from "./rpc.ts";',
    "server/rpc.ts": `import {defineHandler} from "hamur/server"
 const echo=defineHandler({handler:input=>input})
 export const rpc=defineHandler({route:"/rpc",websocket:{origin:"same"},jsonRpc:{methods:{echo}}})`,
  })
  expect(await source(app)).toContain("bunSocketSettings(await handler.socketOptions())")
  await build(app)
  const served = await serveOutput(app.options.rootDir, "bun")
  const ws = new WebSocket(served.origin.replace("http", "ws") + "/rpc")
  try {
    const message = await new Promise<string>((resolve, reject) => {
      ws.onopen = () => ws.send(JSON.stringify({ jsonrpc: "2.0", method: "echo", params: { n: 2 }, id: 1 }))
      ws.onerror = reject
      ws.onmessage = (e) => resolve(e.data)
    })
    expect(JSON.parse(message)).toMatchObject({ id: 1, result: { n: 2 } })
  } finally {
    ws.close()
    await served.stop()
  }
}, 30000)

test("cron starts on listen and runs the task through the built server", async () => {
  const files = {
    "server/tasks/tick.ts": task,
    "plugin clock": `export default () => { Bun.cron = (schedule, run) => {
 globalThis.fire=run
 return {stop(){},unref(){}}
 } }`,
    "GET /tick": `export default async () => {await globalThis.fire();return String(globalThis.fired)}`,
  }
  expect(await source(await appOf(files, { tasks: { runOnStart: ["tick"] } }))).not.toContain("/presets/bun-cron.ts")
  const app = await appOf(files, { scheduledTasks: { "@daily": "tick" } })
  expect(await source(app)).toContain("startCron(")
  await build(app)
  const served = await serveOutput(app.options.rootDir, "bun")
  try {
    expect(await (await fetch(served.origin + "/tick")).text()).toBe("true")
  } finally {
    await served.stop()
  }
}, 30000)

for (const way of ["re-export", "plugin", "module", "computed key", "package"]) {
  test(`the bridge streams a response (${way})`, async () => {
    const wrap = 'wrap((req,res)=>{res.write(req.socket.remoteAddress?"stream":"missing");res.end(req.url)})'
    const plugin = `import {fromNodeHandler as wrap} from "hamur/server"
 export default async ()=>{await Promise.resolve();globalThis.nodeRoute=${wrap}}`
    const files: Record<string, string> = { "GET /stream": "export default event=>globalThis.nodeRoute(event);" }
    if (way === "re-export") {
      files["server/bridge.ts"] = 'export {fromNodeHandler as wrap} from "hamur/server";'
      files["GET /stream"] = `import {wrap} from "../bridge.ts"; export default ${wrap};`
    } else if (way === "package") {
      files["node_modules/legacy/package.json"] = JSON.stringify({
        name: "legacy",
        type: "module",
        exports: "./index.js",
      })
      files["node_modules/legacy/index.js"] = 'export {fromNodeHandler as wrap} from "hamur/server"'
      files["GET /stream"] = `import {wrap} from "legacy"; export default ${wrap};`
    } else if (way === "computed key") {
      files["GET /stream"] = `export default async event=>{
 const name="data:text/javascript,export default 'fromNode'+'Handler'"
 const key=(await import(name)).default
 const wrap=(await import("hamur/server"))[key]
 return ${wrap}(event)
 };`
    } else if (way === "plugin") files["plugin node"] = plugin
    else {
      files["modules/bridge/server.ts"] =
        'import {defineServer} from "hamur/server"; import setup from "./setup.ts"; export default defineServer({plugins:[setup]});'
      files["modules/bridge/setup.ts"] = plugin
    }
    const use =
      way === "module"
        ? [
            defineModule({
              meta: { name: "bridge" },
              setup() {
                addServer(join(apps.at(-1)!.root, "modules/bridge/server.ts"))
              },
            })(),
          ]
        : []
    const app = await appOf(files, { use })
    const { server } = await build(app)
    const bridge = Object.values(server.metafile!.outputs).some(({ inputs }) =>
      Object.entries(inputs).some(([id, item]) => id.endsWith("presets/node-bridge.ts") && item.bytesInOutput > 0),
    )
    expect(bridge).toBe(true)
    const served = await serveOutput(app.options.rootDir, "bun")
    try {
      expect(await (await fetch(served.origin + "/stream")).text()).toBe("stream/stream")
    } finally {
      await served.stop()
    }
  }, 30000)
}

test("the built server refuses a handler defined by an external copy of hamur", async () => {
  const app = await appOf(
    {
      "server/index.ts": 'export { chat } from "./chat.ts";',
      "server/chat.ts": `import { defineHandler } from "hamur/server"
export const chat = defineHandler({ route: "/chat", websocket: { open() {} } })`,
    },
    { build: { external: ["hamur"] } },
  )
  await build(app)
  await expect(import(join(app.options.outputDir, "server/index.mjs"))).rejects.toMatchObject({ code: "HAMUR_E2491" })
}, 30000)

test("a package can call a socket in process from a lazy HTTP route", async () => {
  const app = await appOf({
    "GET /chat": 'import {chat} from "chat"; export default event=>chat(undefined,{event})',
    "node_modules/chat/package.json": JSON.stringify({ name: "chat", type: "module", exports: "./index.js" }),
    "node_modules/chat/index.js": `import {defineHandler} from "hamur/server"
      export const chat=defineHandler({route:"/internal", websocket:{open(peer){peer.send("ready")}}})`,
  })
  expect(await source(app)).not.toContain("bunSockets(")
  await build(app)
  const served = await serveOutput(app.options.rootDir, "bun")
  const ws = new WebSocket(served.origin.replace("http", "ws") + "/chat")
  try {
    expect(
      await new Promise((resolve, reject) => {
        ws.onmessage = (e) => resolve(e.data)
        ws.onerror = reject
      }),
    ).toBe("ready")
  } finally {
    ws.close()
    await served.stop()
  }
}, 30000)

test("an HTTP-only server publishes locally and removes a departing member", async () => {
  const app = await appOf(
    {
      "GET /room": `import {publish,subscribe,presence} from "hamur/server"
 export default async ()=>{
 const first=new AbortController(), second=new AbortController()
 try {
 const inbox=subscribe("room",{signal:first.signal})[Symbol.asyncIterator]()
 const read=inbox.next()
 await publish("room","hello")
 const members=presence("room",{id:"one"},{signal:first.signal})[Symbol.asyncIterator]()
 await members.next()
 presence("room",{id:"two"},{signal:second.signal})
 const joined=(await members.next()).value.length
 second.abort()
 return {message:(await read).value,joined,left:(await members.next()).value.length}
 }finally{first.abort();second.abort()}
 }`,
      "public/private.txt": "hidden",
    },
    { routeRules: { "/private.txt": { ipRestriction: { allow: ["192.0.2.1/32"] } } } },
  )
  expect(await source(app)).not.toContain("bunSockets(")
  await build(app)
  const served = await serveOutput(app.options.rootDir, "bun")
  try {
    expect(await (await fetch(served.origin + "/room", { signal: AbortSignal.timeout(5000) })).json()).toEqual({
      message: "hello",
      joined: 2,
      left: 1,
    })
    expect((await fetch(served.origin + "/private.txt")).status).toBe(403)
  } finally {
    await served.stop()
  }
}, 30000)
