import { afterEach, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages, writeDoorFiles } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const STALE = "The Hamur config changed; restart the host"
const MISSING_CONFIG =
  "createDevMiddleware needs Bun to start with the generated config: run bun --config=.hamur/dev/bunfig.toml <file>"

const HOST = `import { createDevMiddleware } from "hamur/kit";

const dev = await createDevMiddleware();
const results: string[] = [];
const server = Bun.serve({
  port: 0,
  hostname: "localhost",
  development: { hmr: true },
  routes: {
    ...dev.routes,
    "/health": new Response("ok"),
    "/host/results": () => Response.json(results),
    "/host/exit-listeners": () => new Response(String(process.listenerCount("exit"))),
    "/host/close": async () => {
      await dev.close();
      return new Response("closed");
    },
  },
  async fetch(request, server) {
    const { pathname } = new URL(request.url);
    if (pathname === "/host/socket") return server.upgrade(request, { data: { own: true } }) ? undefined : new Response("upgrade failed", { status: 400 });
    const answer = await dev.fetch(request, server);
    results.push(pathname + " " + (answer === null ? "null" : answer === undefined ? "undefined" : "response"));
    if (answer === null) return;
    return answer ?? new Response("host " + pathname + " " + (request.method === "POST" ? await request.text() : ""));
  },
  websocket: {
    open: (ws) => dev.websocket.open?.(ws),
    message(ws, message) {
      dev.websocket.message?.(ws, message);
      if (!ws.data?.hamur) ws.send("own " + message);
    },
    close: (ws, code, reason) => dev.websocket.close?.(ws, code, reason),
  },
});
console.log("host listening " + server.url.origin);
`

const roots: string[] = []
const hosts: Bun.Subprocess[] = []
afterEach(async () => {
  for (const host of hosts.splice(0)) {
    host.kill("SIGKILL")
    await host.exited
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function until<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  what: string,
  output: () => string,
  ms = 60_000,
): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error("Timed out waiting for " + what + "; last value " + JSON.stringify(last) + "\n" + output())
}

/** Pids other than `except` whose environment carries the marker: every process the host's dev middleware started. */
async function marked(marker: string, except: number): Promise<number[]> {
  const found: number[] = []
  for (const entry of await readdir("/proc")) {
    if (!/^\d+$/.test(entry) || Number(entry) === except || Number(entry) === process.pid) continue
    const environ = await readFile("/proc/" + entry + "/environ", "latin1").catch(() => "")
    if (environ.split("\0").includes("HAMUR_TEST_MARKER=" + marker)) found.push(Number(entry))
  }
  return found
}

const HOME = 'export default function Home(): string {\n  return "<h1>home from hamur</h1>";\n}\n'

async function hostApp(home = HOME): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-middleware-"))
  roots.push(root)
  await mkdir(join(root, "app/pages"), { recursive: true })
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "dev-middleware", type: "module" }))
  await writeFile(
    join(root, "hamur.config.ts"),
    "import { defineConfig } from " + DEFINE_CONFIG + '\nexport default defineConfig(() => ({ framework: "html" }));\n',
  )
  await writeFile(join(root, "app/pages/index.ts"), home)
  await writeDoorFiles(root, {
    "POST /api/echo": 'export default async (event) => new Response("echo " + (await event.request.text()));\n',
  })
  await writeFile(join(root, "host.ts"), HOST)
  await linkPackages(root)
  return root
}

function start(root: string, args: string[], marker: string) {
  const host = track(
    Bun.spawn([process.execPath, ...args, "host.ts"], {
      cwd: root,
      env: { ...process.env, HAMUR_TEST_MARKER: marker },
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  hosts.push(host)
  let text = ""
  const decoder = new TextDecoder()
  for (const stream of [host.stdout, host.stderr]) {
    void (async () => {
      for await (const chunk of stream) text += decoder.decode(chunk, { stream: true })
    })()
  }
  return { host, output: () => text }
}

const linux = existsSync("/proc/self/environ")

/** The first start without `--config` writes the generated file and stops with the message. */
async function configWritten(root: string): Promise<void> {
  const first = start(root, [], "first")
  expect(await Promise.race([first.host.exited, Bun.sleep(60_000).then(() => "still running")])).not.toBe(
    "still running",
  )
  await until(
    async () => first.output(),
    (text) => text.includes(MISSING_CONFIG),
    "the missing-config message",
    first.output,
    10_000,
  )
}

async function startHost(root: string, marker: string) {
  const started = start(root, ["--config=.hamur/dev/bunfig.toml"], marker)
  const origin = (await until(
    async () => started.output().match(/host listening (\S+)/)?.[1],
    (value) => value !== undefined,
    "the host server",
    started.output,
  ))!
  return { ...started, origin }
}

function openSocket(url: string, origin: string, output: () => string): Promise<WebSocket> {
  const socket = new WebSocket(url, { headers: { origin } } as never)
  return new Promise<WebSocket>((opened, failed) => {
    socket.addEventListener("open", () => opened(socket))
    socket.addEventListener("error", () => failed(new Error("the socket " + url + " did not open\n" + output())))
    socket.addEventListener("close", () =>
      failed(new Error("the socket " + url + " closed before it opened\n" + output())),
    )
  })
}

test("a host started without the generated config gets the exact message, and the file is written for the next start", async () => {
  const root = await hostApp()
  const { host, output } = start(root, [], "none")
  const code = await Promise.race([host.exited, Bun.sleep(60_000).then(() => "still running")])
  expect(code).not.toBe("still running")
  await until(
    async () => output(),
    (text) => text.includes(MISSING_CONFIG),
    "the missing-config message",
    output,
    10_000,
  )
  expect(code).not.toBe(0)
  expect(output()).not.toContain("host listening")
  expect(existsSync(join(root, ".hamur/dev/bunfig.toml"))).toBe(true)
}, 120_000)

test("a companion process of the dev middleware starts after dev:ready", async () => {
  const root = await hostApp()
  const [ready, order] = [join(root, ".hamur/ready"), join(root, ".hamur/order")]
  const script =
    'const fs = require("node:fs"); fs.writeFileSync(process.env.ORDER, String(fs.existsSync(process.env.READY)));'
  await mkdir(join(root, "modules"), { recursive: true })
  await writeFile(
    join(root, "modules/order.ts"),
    `import { writeFileSync } from "node:fs";
import { defineModule, startDevProcess } from "hamur/kit";

export default defineModule({
  meta: { name: "order" },
  hooks: {
    "dev:ready": async () => {
      await Bun.sleep(500);
      writeFileSync(${JSON.stringify(ready)}, "");
    },
  },
  setup() {
    startDevProcess({ name: "order", command: process.execPath, args: ["-e", ${JSON.stringify(script)}], env: { ORDER: ${JSON.stringify(order)}, READY: ${JSON.stringify(ready)} } });
  },
});
`,
  )
  await writeFile(
    join(root, "hamur.config.ts"),
    'import order from "./modules/order.ts";\nimport { defineConfig } from ' +
      DEFINE_CONFIG +
      ';\nexport default defineConfig(() => ({ framework: "html", use: [order()] }));\n',
  )
  await configWritten(root)
  const { output, origin } = await startHost(root, "order")
  await (await fetch(origin + "/", { headers: { accept: "text/html" } })).body?.cancel()
  const seen = await until(
    () => readFile(order, "utf8").catch(() => ""),
    (text) => text !== "",
    "the companion process",
    output,
  )
  expect(seen).toBe("true")
}, 180_000)

test.skipIf(!linux)(
  "a host Bun.serve serves / from Hamur, /health and /other itself, upgrades Hamur's socket with null, and close() leaves no process",
  async () => {
    const root = await hostApp()
    await configWritten(root)

    const marker = process.pid + "-" + Math.random().toString(36).slice(2)
    const { host, output, origin } = await startHost(root, marker)

    const home = await until(
      () =>
        fetch(origin + "/", { headers: { accept: "text/html" } }).then(async (response) => ({
          status: response.status,
          text: await response.text(),
        })),
      (page) => page.status === 200,
      "the Hamur page",
      output,
    )
    expect(home.text).toContain("<h1>home from hamur</h1>")

    const health = await fetch(origin + "/health")
    expect({ status: health.status, text: await health.text() }).toEqual({ status: 200, text: "ok" })
    const other = await fetch(origin + "/other")
    expect({ status: other.status, text: await other.text() }).toEqual({ status: 200, text: "host /other " })
    const posted = await fetch(origin + "/other", { method: "POST", body: "the body" })
    expect(await posted.text()).toBe("host /other the body")
    const echoed = await fetch(origin + "/api/echo", { method: "POST", body: "to hamur" })
    expect({ status: echoed.status, text: await echoed.text() }).toEqual({ status: 200, text: "echo to hamur" })

    const reload = await openSocket(origin.replace(/^http/, "ws") + "/_hamur/reload", origin, output)
    reload.close()
    const own = await openSocket(origin.replace(/^http/, "ws") + "/host/socket", origin, output)
    const reply = new Promise<string>((received) =>
      own.addEventListener("message", (event) => received(String(event.data))),
    )
    own.send("ping")
    expect(await reply).toBe("own ping")
    own.close()

    const results = (await (await fetch(origin + "/host/results")).json()) as string[]
    expect(results).toContain("/ response")
    expect(results).toContain("/other undefined")
    expect(results).toContain("/_hamur/reload null")
    expect(results).not.toContain("/health response")

    await writeFile(
      join(root, "hamur.config.ts"),
      "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "html", app: { head: { title: "edited" } } }));\n',
    )
    const stale = await until(
      () => fetch(origin + "/").then(async (response) => ({ status: response.status, text: await response.text() })),
      (page) => page.status === 503,
      "the stale answer",
      output,
    )
    expect(stale.text).toBe(STALE)
    expect(await (await fetch(origin + "/health")).text()).toBe("ok")

    expect((await marked(marker, host.pid)).length).toBeGreaterThan(0)
    const listeners = async () => Number(await (await fetch(origin + "/host/exit-listeners")).text())
    const held = await listeners()
    expect(await (await fetch(origin + "/host/close")).text()).toBe("closed")
    expect(await listeners()).toBeLessThan(held)
    await until(
      () => marked(marker, host.pid),
      (left) => left.length === 0,
      "every process the dev middleware started to exit",
      output,
      10_000,
    )
    expect(host.exitCode).toBeNull()
    expect(await (await fetch(origin + "/")).text()).toBe("host / ")
  },
  180_000,
)

test("during a Hamur build error a host path stays the host's, and Hamur's page shows the error", async () => {
  const root = await hostApp('import "./missing-module.ts";\n\n' + HOME)
  await configWritten(root)
  const { output, origin } = await startHost(root, "build-error")
  const other = await fetch(origin + "/other", { headers: { accept: "text/html" } })
  expect({ status: other.status, text: await other.text() }).toEqual({ status: 200, text: "host /other " })
  const home = await fetch(origin + "/", { headers: { accept: "text/html" } })
  await home.body?.cancel()
  expect(home.status, output()).toBeGreaterThanOrEqual(500)
}, 180_000)
