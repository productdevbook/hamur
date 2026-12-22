import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http"
import type { AddressInfo } from "node:net"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { getPreset, selectPreset } from "./index.ts"
import { checkPreset } from "./check.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

type Next = (error?: unknown) => void
type Link = (req: IncomingMessage, res: ServerResponse, next: Next) => unknown

interface Entry {
  handler(req: IncomingMessage, res: ServerResponse, next?: Next): Promise<void>
  fetch(request: Request): Promise<Response>
  close(): Promise<void>
  middleware(options?: {
    fallthrough?: boolean
  }): (req: IncomingMessage, res: ServerResponse, next?: Next) => Promise<void>
}

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "/api/hello": `export default () => ({ hello: "world" });`,
  "plugin closing": `export default (server) => { server.hooks.hook("close", () => { globalThis.__hamurClosed = (globalThis.__hamurClosed ?? 0) + 1; }); };`,
}

function connectChain(links: Link[]) {
  return (req: IncomingMessage, res: ServerResponse) => {
    let index = 0
    const next: Next = (error) => {
      const link = links[index++]
      if (error || !link) {
        res.statusCode = error ? 500 : 404
        return void res.end(error ? "chain error" : "end of chain")
      }
      link(req, res, next)
    }
    next()
  }
}

function listen(server: Server): Promise<string> {
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)),
  )
}

const closeServer = (server: Server) =>
  new Promise<void>((resolve) => (server.close(() => resolve()), server.closeAllConnections()))

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

async function built(preset: string): Promise<string> {
  const app = await createApp(
    FILES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)} }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  return join(app.root, ".output/server/index.mjs")
}

describe("the node-middleware preset", () => {
  let entryFile: string
  let entry: Entry

  beforeAll(async () => {
    entryFile = await built("node-middleware")
    entry = (await import(entryFile)) as Entry
  }, 60_000)

  test("the preset is a node target that serves no files and is never detected", () => {
    const preset = getPreset("node-middleware")
    expect({ target: preset.serverTarget, serveStatic: preset.serveStatic }).toEqual({
      target: "node",
      serveStatic: false,
    })
    expect(selectPreset({ HAMUR_PRESET: "", VERCEL: "", NETLIFY: "", CF_PAGES: "", WORKERS_CI: "" })).toBe("bun")
  })

  test("the entry exports handler, fetch, close and middleware, and fetch answers a page", async () => {
    expect(Object.keys(entry).sort()).toEqual(["close", "fetch", "handler", "middleware"])
    const response = await entry.fetch(new Request("http://x/"))
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<h1>home</h1>")
  })

  test("importing the entry opens no port: a node process that imports it exits by itself", async () => {
    const script = `const entry = await import(process.argv[1]); console.log(JSON.stringify({ exports: Object.keys(entry).sort(), servers: process.getActiveResourcesInfo().filter((name) => name === "TCPServerWrap").length }));`
    const child = track(
      Bun.spawn(["node", "--input-type=module", "-e", script, pathToFileURL(entryFile).href], {
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, PORT: "0" },
      }),
    )
    const [code, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])
    if (code !== 0) throw new Error(`node exited ${code}:\n${stderr}`)
    expect(JSON.parse(stdout.trim().split("\n").at(-1)!)).toEqual({
      exports: ["close", "fetch", "handler", "middleware"],
      servers: 0,
    })
  }, 30_000)

  test("handler, mounted on node:http, answers a page, a server route and the 404 page", async () => {
    const server = createServer(connectChain([(req, res, next) => entry.handler(req, res, next)]))
    const base = await listen(server)
    try {
      const page = await fetch(`${base}/`)
      expect([page.status, await page.text()]).toEqual([200, expect.stringContaining("<h1>home</h1>")])
      const route = await fetch(`${base}/api/hello`)
      expect(await route.json()).toEqual({ hello: "world" })
      const missing = await fetch(`${base}/nope`, { headers: { accept: "text/html" } })
      expect(missing.status).toBe(404)
      expect(await missing.text()).not.toBe("end of chain")
    } finally {
      await closeServer(server)
    }
  })

  test("middleware({ fallthrough: true }) answers a page and a route, and calls next() for what nothing matched", async () => {
    const host: Link = (_req, res) => {
      res.statusCode = 418
      res.end("host")
    }
    const server = createServer(connectChain([entry.middleware({ fallthrough: true }), host]))
    const base = await listen(server)
    try {
      expect(await (await fetch(`${base}/`)).text()).toContain("<h1>home</h1>")
      expect(await (await fetch(`${base}/api/hello`)).json()).toEqual({ hello: "world" })
      for (const accept of ["text/html", "application/json"]) {
        const next = await fetch(`${base}/nope`, { headers: { accept } })
        expect([next.status, await next.text()]).toEqual([418, "host"])
      }
      const post = await fetch(`${base}/nope`, { method: "POST", body: "x" })
      expect(post.status).toBe(418)
    } finally {
      await closeServer(server)
    }
  })

  test("without fallthrough the middleware answers the 404 page itself", async () => {
    const server = createServer(connectChain([entry.middleware(), (_req, res) => void res.end("host")]))
    const base = await listen(server)
    try {
      const missing = await fetch(`${base}/nope`, { headers: { accept: "text/html" } })
      expect(missing.status).toBe(404)
      expect(await missing.text()).not.toBe("host")
    } finally {
      await closeServer(server)
    }
  })

  test("close() runs the close hook", async () => {
    const seen = () => (globalThis as { __hamurClosed?: number }).__hamurClosed ?? 0
    expect(seen()).toBe(0)
    await entry.close()
    expect(seen()).toBe(1)
  })
})

describe("tasks.runOnStart and the standard entry under Bun.serve", () => {
  test("tasks.runOnStart is refused with the preset's message", async () => {
    const hamur = {
      options: { rootDir: "/", storage: {}, routeRules: {}, scheduledTasks: {}, tasks: { runOnStart: ["warm"] } },
      serverRoutes: [],
    } as unknown as HamurContext
    await expect(checkPreset(hamur, getPreset("node-middleware"))).rejects.toThrow(
      'tasks.runOnStart is not supported on the "node-middleware" preset: the host starts the process; call the task from the host',
    )
  })

  test("a Bun.serve script calling the standard entry's fetch serves pages", async () => {
    const file = await built("standard")
    const root = join(file, "../../..")
    const script = join(root, "serve.ts")
    await Bun.write(
      script,
      `import app from ${JSON.stringify(file)};\nconst server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: (request) => app.fetch(request) });\nconsole.log(server.port);\n`,
    )
    const child = track(Bun.spawn([process.execPath, script], { cwd: root, stdout: "pipe", stderr: "pipe" }))
    try {
      const reader = child.stdout.getReader()
      const first = await reader.read()
      const port = Number(new TextDecoder().decode(first.value).trim())
      expect(Number.isInteger(port)).toBe(true)
      const page = await fetch(`http://127.0.0.1:${port}/`)
      expect(page.status).toBe(200)
      expect(await page.text()).toContain("<h1>home</h1>")
      expect((await fetch(`http://127.0.0.1:${port}/api/hello`)).status).toBe(200)
    } finally {
      child.kill()
      await child.exited
    }
  }, 60_000)
})
