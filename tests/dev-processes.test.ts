import { afterEach, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { DevProcessInfo } from "../packages/hamur/src/kit/index.ts"
import { filterLogs, LOG_LEVELS, parseLogEvent, type LogEntry } from "../packages/devtools/src/tabs/terminals-model.ts"
import { doorFiles, linkPackages, writeDoorFiles } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"
import { removeDirectory } from "./utils/remove.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const cleanup: Array<() => Promise<void>> = []
afterEach(async () => {
  for (const step of cleanup.splice(0)) await step()
})

function freePort(): number {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const { port } = probe
  probe.stop(true)
  return port!
}

/** Pids whose environment carries this session's marker (the CLI, the runner and every SSR process). */
async function marked(marker: string): Promise<Array<{ pid: number; runner: boolean }>> {
  const found: Array<{ pid: number; runner: boolean }> = []
  for (const entry of await readdir("/proc")) {
    if (!/^\d+$/.test(entry)) continue
    const environ = await readFile(`/proc/${entry}/environ`, "latin1").catch(() => "")
    const vars = environ.split("\0")
    if (!vars.includes(`HAMUR_TEST_MARKER=${marker}`)) continue
    const cmdline = await readFile(`/proc/${entry}/cmdline`, "latin1").catch(() => "")
    found.push({ pid: Number(entry), runner: cmdline.includes("dev/runner.ts") })
  }
  return found
}

async function waitFor<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, ms = 20_000): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    last = await read().catch(() => undefined)
    if (last !== undefined && done(last)) return last
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}`)
}

async function session(signal: "SIGTERM" | "SIGKILL") {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-procs-"))
  const marker = `${process.pid}-${Math.random().toString(36).slice(2)}`
  await mkdir(join(dir, "app/pages"), { recursive: true })
  await writeFile(join(dir, "package.json"), JSON.stringify({ name: "procs", type: "module" }))
  await writeFile(
    join(dir, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html" }));\n`,
  )
  await writeFile(
    join(dir, "app/pages/index.ts"),
    `export default function Home(): string {\n  return "<h1>home</h1>";\n}\n`,
  )
  await writeDoorFiles(dir, {
    "plugin tick": `import { definePlugin } from "hamur/server";\n\nexport default definePlugin(() => {\n  setInterval(() => {}, 1000);\n});\n`,
    "/api/slow": `export default async () => {\n  await Bun.sleep(60_000);\n  return { slow: true };\n};\n`,
    "/api/hello": `export default () => ({ hello: 1 });\n`,
  })
  await linkPackages(dir)
  const port = freePort()
  const origin = `http://localhost:${port}`
  const proc = Bun.spawn([process.execPath, CLI, "dev", dir, "--port", String(port)], {
    cwd: dir,
    stdin: "ignore",
    stdout: "ignore",
    stderr: "ignore",
    env: { ...process.env, HAMUR_TEST_MARKER: marker },
  })
  cleanup.push(async () => {
    for (const { pid } of await marked(marker)) process.kill(pid, "SIGKILL")
    proc.kill("SIGKILL")
    await rm(dir, { recursive: true, force: true })
  })

  await waitFor(
    () => fetch(`${origin}/api/hello`).then((response) => response.json()),
    (body) => (body as { hello: number }).hello === 1,
    "the dev server",
  )
  const slow = fetch(`${origin}/api/slow`).catch(() => undefined)
  await Bun.sleep(300)
  await writeFile(
    join(dir, "server/handlers/route_api_hello.ts"),
    doorFiles({ "/api/hello": `export default () => ({ hello: 2 });\n` })["server/handlers/route_api_hello.ts"]!,
  )
  await waitFor(
    () => fetch(`${origin}/api/hello`).then((response) => response.json()),
    (body) => (body as { hello: number }).hello === 2,
    "the swapped generation",
  )
  const before = await marked(marker)
  expect(before.filter((entry) => !entry.runner && entry.pid !== proc.pid).length).toBeGreaterThanOrEqual(2)

  if (signal === "SIGTERM") proc.kill("SIGTERM")
  else process.kill(before.find((entry) => entry.runner)!.pid, "SIGKILL")
  await proc.exited
  void slow
  await waitFor(
    () => marked(marker),
    (left) => left.length === 0,
    "every process of the dev session to exit",
    10_000,
  )
}

const linux = existsSync("/proc/self/environ")

test.skipIf(!linux)(
  "SIGTERM to hamur dev ends every SSR generation, including a retired one with a request in flight",
  async () => {
    await session("SIGTERM")
  },
  60_000,
)

test.skipIf(!linux)(
  "SSR processes exit when the runner is killed without closing them",
  async () => {
    await session("SIGKILL")
  },
  60_000,
)

const roots: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  // hamur dev cannot end its processes when Windows terminates it.
  if (process.platform === "win32")
    for (const root of roots) {
      const pid = Number((await readFile(join(root, "pids.txt"), "utf8").catch(() => "")).trim().split("\n").at(-1))
      if (pid && alive(pid)) process.kill(pid, "SIGKILL")
    }
  await Promise.all(roots.splice(0).map((root) => removeDirectory(root)))
})

async function until<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  what: string,
  output: () => string,
  ms = 30_000,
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
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output()}`)
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

const TICKER = `require("node:fs").appendFileSync(process.env.PIDS, process.pid + "\\n"); for (let i = 0; i < 1100; i++) console.log("line " + i); setTimeout(() => console.error("warned"), 300); setInterval(() => {}, 1000);`

const CONFIG = `import devtools from "@hamur/devtools";
import watch from "./modules/watch.ts";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [devtools(), watch()] }));\n`

async function startWithProcesses() {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-processes-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  const pids = join(root, "pids.txt")
  await writeDoorFiles(root, {
    "hamur.config.ts": CONFIG,
    "modules/watch.ts": `import { defineModule, startDevProcess } from "hamur/kit";\n\nexport default defineModule({\n  meta: { name: "watch" },\n  setup() {\n    startDevProcess({ name: "ticker", command: process.execPath, args: ["-e", ${JSON.stringify(TICKER)}], env: { PIDS: ${JSON.stringify(pids)} } });\n    startDevProcess({ name: "ghost", command: "hamur-no-such-command-870" });\n  },\n});\n`,
  })
  await linkPackages(root)
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", "0"], {
    cwd: root,
    env: process.env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  let text = ""
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) text += decoder.decode(chunk)
    })()
  }
  const output = () => text
  const base = (await until(
    async () => text.match(/Local: (\S+)\/\n/)?.[1],
    (value) => value !== undefined,
    "the dev server",
    output,
  ))!
  const readPids = async () => (await readFile(pids, "utf8").catch(() => "")).split("\n").filter(Boolean).map(Number)
  return { root, base, proc, output, readPids }
}

test("startDevProcess runs with hamur dev, keeps its last 1000 lines, restarts and kills from api/processes", async () => {
  const { root, base, output, readPids } = await startWithProcesses()
  const api = `${base}/_hamur/devtools/api/processes`
  const list = async () => (await (await fetch(api)).json()) as DevProcessInfo[]
  const byName = async (name: string) => (await list()).find((row) => row.name === name)!

  const ticker = await until(
    () => byName("ticker"),
    (row) => row?.lines.at(-1) === "warned",
    "the ticker's output",
    output,
  )
  expect(ticker).toMatchObject({ name: "ticker", module: "watch", command: process.execPath, status: "running" })
  expect(ticker.lines).toHaveLength(1000)
  expect(ticker.lines[0]).toBe("line 101")
  expect(ticker.lines.at(-2)).toBe("line 1099")
  expect(ticker.stderr).toEqual([999])
  expect(output()).toContain("[ticker] line 1099\n")
  expect(await byName("ghost")).toMatchObject({ status: "failed", lines: [] })
  expect(output()).toContain("[hamur] dev process ghost could not start: ")
  const [first] = await readPids()

  const post = (path: string, headers: Record<string, string> = {}) =>
    fetch(`${api}/${path}`, { method: "POST", headers })
  const restarted = await post("ticker/restart")
  expect(restarted.status).toBe(204)
  expect(alive(first!)).toBe(false)
  const second = (await until(readPids, (pids) => pids.length === 2, "the restarted ticker", output)).at(-1)!
  expect(alive(second)).toBe(true)
  expect((await byName("ticker")).status).toBe("running")

  expect((await post("ticker/kill")).status).toBe(204)
  expect(alive(second)).toBe(false)
  expect(await byName("ticker")).toMatchObject({ status: "exited" })
  expect(output()).toMatch(/\[hamur\] dev process ticker exited with code \d+/)

  const missing = await post("nope/restart")
  expect({ status: missing.status, body: await missing.json() }).toEqual({
    status: 404,
    body: { error: 'No dev process "nope"' },
  })
  const get = await fetch(`${api}/ticker/restart`)
  expect(get.status).toBe(405)
  await get.body?.cancel()
  const cross = await post("ticker/restart", { origin: "https://evil.example" })
  expect({ status: cross.status, text: await cross.text() }).toEqual({
    status: 403,
    text: "Cross-site request to /_hamur/devtools/api/processes/ticker/restart refused",
  })
  expect(await readPids()).toHaveLength(2)

  expect((await post("ticker/restart")).status).toBe(204)
  const third = (await until(readPids, (pids) => pids.length === 3, "the ticker again", output)).at(-1)!
  await writeFile(join(root, "hamur.config.ts"), `${CONFIG}\n`)
  const fourth = (await until(readPids, (pids) => pids.length === 4, "the ticker of the restarted runner", output)).at(
    -1,
  )!
  expect(alive(third)).toBe(false)
  await Bun.sleep(500)
  expect((await readPids()).filter(alive)).toEqual([fourth])
}, 120_000)

test.skipIf(process.platform === "win32")(
  "a dev process ends with hamur dev (skipped on Windows: a SIGTERM ends the process at once)",
  async () => {
    const { proc, output, readPids } = await startWithProcesses()
    const [pid] = await until(readPids, (pids) => pids.length === 1, "the ticker", output)
    expect(alive(pid!)).toBe(true)
    await stopProcess(proc)
    expect(alive(pid!)).toBe(false)
  },
  120_000,
)

test("the Terminals tab's request id filter shows a fixture request's lines and no other request's", async () => {
  const { base, output } = await startWithProcesses()
  await until(
    async () => (await (await fetch(`${base}/_hamur/devtools/api/processes`)).json()) as DevProcessInfo[],
    (rows) => rows.find((row) => row.name === "ticker")?.lines.at(-1) === "warned",
    "the ticker's output",
    output,
  )
  const page = await fetch(`${base}/log-boom`, { headers: { accept: "text/html" } })
  const id = page.headers.get("x-request-id")!
  await page.text()
  const about = await fetch(`${base}/about`, { headers: { accept: "text/html" } })
  const other = about.headers.get("x-request-id")!
  await about.text()
  expect(id).toBeString()
  expect(other).not.toBe(id)

  const read = async () => {
    const text = await (await fetch(`${base}/_hamur/logs?once=1`)).text()
    return text
      .split("\n")
      .filter((line) => line.startsWith("data: "))
      .flatMap((line) => parseLogEvent(line.slice(6)) ?? [])
  }
  const levels = new Set(LOG_LEVELS)
  const records: LogEntry[] = await until(
    read,
    (all) =>
      filterLogs(all, { levels, reqId: other }).length > 0 &&
      filterLogs(all, { levels, reqId: id }).some((record) => record.msg.startsWith("GET /log-boom ")),
    "the two requests' lines",
    output,
  )
  const own = filterLogs(records, { levels, reqId: id })
  expect(own.map(({ msg }) => msg)).toContain("before <b>")
  expect(own.every((record) => record.bindings.reqId === id)).toBe(true)
  expect(own.some((record) => record.bindings.name === "ticker")).toBe(false)
  expect(filterLogs(records, { levels, reqId: other }).map(({ msg }) => msg)).toEqual([
    expect.stringMatching(/^GET \/about 200 /),
  ])
  expect(records.some((record) => record.bindings.name === "ticker")).toBe(true)
}, 120_000)
