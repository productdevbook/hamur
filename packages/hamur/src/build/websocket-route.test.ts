import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { defineHandler } from "../runtime/function.ts"
import { build } from "./build.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { doorFiles, functionTableModule } from "./functions.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const TIMEOUT = 60_000
const ANSWER = "websocket cannot be used with input, output, events, raw or status: a socket has hooks, not an answer"
const H = `import { defineHandler } from "hamur/server";\n`
const SOCKET = `${H}export const chat = defineHandler({
  route: "/_ws/:room",
  websocket: {
    open(peer) { peer.send("hi"); },
    message(peer, message) { peer.send(\`echo \${message}\`); },
  },
});\n`
const DOOR = { "server/index.ts": `export { chat } from "./chat.ts";\n`, "server/chat.ts": SOCKET }
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function appOf(files: Record<string, string>, config?: string): Promise<FakeApp> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(app)
  await linkPackages(app.root)
  return app
}

const refusal = async (options: string) => {
  const app = await appOf({
    "server/index.ts": `export { chat } from "./chat.ts";\n`,
    "server/chat.ts": `${H}export const chat = defineHandler({ ${options} });\n`,
  })
  return createContext({ rootDir: app.root }).then(
    () => "",
    (error: Error) => error.message,
  )
}

function exchange(url: string, headers: Record<string, string> = {}): Promise<string[]> {
  const seen: string[] = []
  const ws = new WebSocket(url, { headers } as unknown as string[])
  return new Promise((resolve, reject) => {
    ws.onerror = () => reject(new Error(`no socket on ${url}`))
    ws.onmessage = ({ data }) => {
      seen.push(String(data))
      if (seen.length === 1) ws.send("x")
      if (seen.length === 2) {
        ws.close()
        resolve(seen)
      }
    }
  })
}

test("a websocket key is one route record, with no stub and no id endpoint", async () => {
  const app = await appOf(DOOR)
  const hamur = await createContext({ rootDir: app.root })
  const records = hamur.serverRoutes.filter(({ fn }) => fn?.export === "chat")
  expect(records.map(({ path, method, fn }) => [path, method, fn?.websocket, fn?.raw])).toEqual([
    ["/_ws/:room", "GET", true, true],
  ])
  const files = doorFiles(hamur)
  expect(functionTableModule(files)).toBe("export default new Map();\n")
})

test(
  "each misuse of websocket is refused at build, with no module run",
  async () => {
    const hooks = "websocket: {}"
    const refused = (text: string) => `server/chat.ts: ${diagnostic("HAMUR_E1170", `export "chat": ${text}`)}`
    expect(await refusal(hooks)).toBe(refused(`websocket needs a route`))
    for (const key of [`input: schema`, `output: schema`, `raw: true`, `status: 201`])
      expect(await refusal(`route: "/ws", ${key}, ${hooks}`)).toBe(refused(`${ANSWER}`))
    expect(await refusal(`route: "/ws", ${hooks}, handler: () => 1`)).toBe(
      refused(`websocket cannot be used with handler: a socket has hooks, not an answer`),
    )
    expect(await refusal(`route: "/ws", method: "POST", ${hooks}`)).toBe(refused(`websocket needs method "GET"`))
  },
  TIMEOUT,
)

test("defineHandler throws the same refusals", () => {
  const define = (options: unknown) => () => defineHandler(options as never)
  expect(define({ websocket: {} })).toThrow("websocket needs a route")
  for (const key of [
    { input: { "~standard": {} } },
    { output: { "~standard": { validate() {} } } },
    { raw: true },
    { status: 201 },
  ])
    expect(define({ route: "/ws", websocket: {}, ...key })).toThrow(ANSWER)
  expect(define({ route: "/ws", websocket: {}, handler() {} })).toThrow("websocket cannot be used with handler")
  expect(define({ route: "/ws", method: "POST", websocket: {} })).toThrow('websocket needs method "GET"')
  expect(define({ route: "/ws", websocket: { open: 1 } })).toThrow('WebSocket hook "open" must be a function')
  expect(define({ route: "/ws", websocket: { orign: "any" } })).toThrow(
    'websocket key "orign" is not a key; use origin, upgrade, open, message, close, error, drain, idleTimeout, ping, maxBackpressure, compress, schema, durableName',
  )
  expect(define({ route: "/ws", websocket: { origin: "other" } })).toThrow(
    'WebSocket option origin must be "same", "any", a list of origins or a function (got "other")',
  )
  expect(define({ route: "/ws", websocket: { origin: ["https://app.example/path"] } })).toThrow(
    'WebSocket origin entry "https://app.example/path" must be an origin',
  )
})

test(
  "a client import fails as a raw one does",
  async () => {
    const app = await appOf({
      ...DOOR,
      "app/pages/index.ts": `import { chat } from "#server";\nexport default () => chat.url;`,
    })
    const message = await createContext({ rootDir: app.root })
      .then(buildClient)
      .then(
        () => "",
        (error: AggregateError) => (error.errors ?? [error]).map(String).join("\n"),
      )
    expect(message).toContain(
      `app/pages/index.ts imports chat from "#server", but it is a websocket: it answers a URL, not a call`,
    )
  },
  TIMEOUT,
)

test(
  "on bun a client exchanges [hi, echo x]; a plain request gets 426, handlerMiddleware gates the upgrade, OpenAPI lists nothing",
  async () => {
    const app = await appOf(
      {
        ...DOOR,
        "server/index.ts": `import { defineServer } from "hamur/server";\nimport { gate } from "./gate.ts";\nexport { chat } from "./chat.ts";\nexport default defineServer({ handlerMiddleware: [gate] });\n`,
        "server/gate.ts": `import { defineMiddleware, createError } from "hamur/server";\nexport const gate = defineMiddleware(({ event }) => { if (event.url.searchParams.has("deny")) throw createError({ status: 401 }); });\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { openapi: true } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "bun")
    try {
      const socket = `${served.origin.replace("http", "ws")}/_ws/lobby`
      expect(await exchange(socket)).toEqual(["hi", "echo x"])
      const plain = await fetch(`${served.origin}/_ws/lobby`)
      expect([plain.status, plain.headers.get("upgrade")]).toEqual([426, "websocket"])
      await expect(exchange(`${socket}?deny=1`)).rejects.toThrow("no socket")
      const refused = await fetch(`${served.origin}/_ws/lobby?deny=1`, {
        headers: {
          connection: "Upgrade",
          upgrade: "websocket",
          "sec-websocket-version": "13",
          "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
        },
      })
      expect(refused.status).toBe(401)
      const document = (await (await fetch(`${served.origin}/_hamur/openapi.json`)).json()) as {
        paths: Record<string, unknown>
      }
      expect(Object.keys(document.paths)).not.toContain("/_ws/{room}")
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)

test(
  "websocket.origin decides a cross-origin upgrade on bun, and the refusal log names the key",
  async () => {
    const app = await appOf({
      ...DOOR,
      "server/chat.ts": `${H}export const chat = defineHandler({
  route: "/_ws/:room",
  websocket: {
    origin: ["https://app.example"],
    open(peer) { peer.send("hi"); },
    message(peer, message) { peer.send(\`echo \${message}\`); },
  },
});\n`,
    })
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "bun")
    try {
      const socket = `${served.origin.replace("http", "ws")}/_ws/lobby`
      expect(await exchange(socket, { origin: "https://app.example" })).toEqual(["hi", "echo x"])
      await expect(exchange(socket, { origin: "https://evil.example" })).rejects.toThrow("no socket")
      await Bun.sleep(50)
      const logged = served
        .output()
        .trim()
        .split("\n")
        .map((line) => (JSON.parse(line) as { msg: string }).msg)
      expect(logged).toContain(
        `Refused a WebSocket upgrade on /_ws/lobby from origin "https://evil.example"; pass origin in websocket to allow it`,
      )
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)

test(
  "static, vercel and netlify refuse the build, naming the door; cloudflare builds it",
  async () => {
    for (const preset of ["static", "vercel", "netlify"]) {
      const app = await appOf(
        DOOR,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)} }));`,
      )
      await expect(createContext({ rootDir: app.root }).then(build)).rejects.toThrow(
        `WebSockets are not supported by the ${preset} preset (server/chat.ts#chat)`,
      )
    }
    const cloudflare = await appOf(
      DOOR,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    await build(await createContext({ rootDir: cloudflare.root }))
    expect(await Bun.file(join(cloudflare.root, ".output/server/index.mjs")).exists()).toBe(true)
  },
  TIMEOUT,
)

test(
  "node .output/server/index.mjs answers the echo; a plain request gets 426",
  async () => {
    const app = await appOf(
      DOOR,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node" }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "node")
    try {
      expect(await exchange(`${served.origin.replace("http", "ws")}/_ws/lobby`)).toEqual(["hi", "echo x"])
      const plain = await fetch(`${served.origin}/_ws/lobby`)
      expect([plain.status, plain.headers.get("upgrade")]).toEqual([426, "websocket"])
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)
