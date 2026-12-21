import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { freePort, linkPackages, serveOutput } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"])

const SPY = `import { appendFileSync } from "node:fs";
import net from "node:net";
import tls from "node:tls";

const log = (host) => appendFileSync(process.env.HAMUR_NET_LOG, String(host) + "\\n");
const hostOf = (args) => {
  const first = args[0];
  if (first !== null && typeof first === "object") return first.path ? undefined : (first.host ?? "localhost");
  if (typeof first === "number" || (typeof first === "string" && /^\\d+$/.test(first))) return typeof args[1] === "string" ? args[1] : "localhost";
  return undefined;
};

const realFetch = globalThis.fetch;
globalThis.fetch = Object.assign((input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  try { log(new URL(url, "http://localhost").hostname.replace(/^\\[|\\]$/g, "")); } catch { log(url); }
  return realFetch(input, init);
}, realFetch);

const socketConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const host = hostOf(args);
  if (host !== undefined) log(host);
  return socketConnect.apply(this, args);
};
const tlsConnect = tls.connect;
tls.connect = function (...args) {
  const host = hostOf(args) ?? (args[0] && args[0].servername) ?? "tls";
  log(host);
  return tlsConnect.apply(this, args);
};
`

let root: string
let parent: string
let logFile: string

const env = () => ({ ...process.env, NO_COLOR: "1", HAMUR_NET_LOG: logFile })

async function seen(): Promise<string[]> {
  return (await readFile(logFile, "utf8").catch(() => "")).split("\n").filter(Boolean)
}

async function outside(): Promise<string[]> {
  return (await seen()).filter((host) => !LOOPBACK.has(host))
}

async function run(args: string[], cwd: string) {
  const proc = Bun.spawn([process.execPath, CLI, ...args], {
    cwd,
    env: env(),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { code, text: stdout + stderr }
}

beforeAll(async () => {
  parent = await mkdtemp(join(tmpdir(), "hamur-net-"))
  root = join(parent, "app")
  logFile = join(parent, "net.log")
  await cp(join(import.meta.dir, "fixtures/basic-react"), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  await writeFile(join(parent, "spy.ts"), SPY)
  await writeFile(join(root, "bunfig.toml"), `preload = [${JSON.stringify(join(parent, "spy.ts"))}]\n`)
})

afterAll(() => rm(parent, { recursive: true, force: true }))

test("the spy records a connection to a non-loopback host", async () => {
  const proc = Bun.spawn([process.execPath, "-e", `await fetch("http://example.invalid/").catch(() => {});`], {
    cwd: root,
    env: env(),
    stdout: "ignore",
    stderr: "ignore",
  })
  await proc.exited
  expect(await outside()).toContain("example.invalid")
  await rm(logFile, { force: true })
})

test("hamur init makes no connection outside this machine", async () => {
  const target = join(parent, "created")
  const result = await run(["init", target, "--framework", "react"], parent)
  expect(result.code, result.text).toBe(0)
  expect(await outside()).toEqual([])
})

test("hamur build makes no connection outside this machine", async () => {
  const result = await run(["build", root], root)
  expect(result.code, result.text).toBe(0)
  expect(await outside()).toEqual([])
})

test("hamur audit without --network makes no connection for the third-party URLs a page names", async () => {
  const site = join(parent, "site")
  await mkdir(join(site, ".output/public"), { recursive: true })
  await writeFile(
    join(site, ".output/public/index.html"),
    '<html><head><script async src="https://example.invalid/x.js"></script></head><body></body></html>',
  )
  const audit = {
    baseURL: "/",
    buildAssetsDir: "_hamur/",
    origins: [],
    densities: [1, 2],
    inlineStyles: 0,
    cache: [],
  }
  await writeFile(join(site, ".output/report.json"), JSON.stringify({ routes: [], server: [], audit }))
  const result = await run(["audit", site], root)
  expect(result.code, result.text).toBe(0)
  expect(result.text).toContain("1 third-party URL not read; --network reads its cache lifetime")
  expect(await outside()).toEqual([])
})

test("hamur dev, started and asked for a page, makes no connection outside this machine", async () => {
  const port = freePort()
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    cwd: root,
    env: env(),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  let output = ""
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  try {
    const deadline = Date.now() + 30_000
    while (!output.includes("Local:")) {
      if (proc.exitCode !== null || Date.now() > deadline) throw new Error(`hamur dev did not start:\n${output}`)
      await Bun.sleep(100)
    }
    const response = await fetch(`http://localhost:${port}/`, { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    await response.text()
    const status = await run(["dev", "status", root], root)
    expect(status.code, status.text).toBe(0)
    const mcp = await fetch(`http://localhost:${port}/_hamur/dev/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json", "mcp-protocol-version": "2025-11-25" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "compile_route", arguments: { path: "/" } },
      }),
    })
    expect(mcp.status).toBe(200)
    await mcp.text()
  } finally {
    await stopProcess(proc)
  }
  expect(await outside()).toEqual([])
})

test("the built basic-react server, started and asked for a page, makes no connection outside this machine", async () => {
  const served = await serveOutput(root, "bun", { HAMUR_NET_LOG: logFile })
  try {
    const response = await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<h1>Home</h1>")
  } finally {
    await served.stop()
  }
  expect(await outside()).toEqual([])
})
