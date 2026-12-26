import { afterAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { failureText } from "../packages/hamur/src/cli/output.ts"
import { processIdentity } from "../packages/hamur/src/dev/lock.ts"
import type { DiagnosticCode } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { linkPackages } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const FIXTURE = join(import.meta.dir, "fixtures/dev-server")
const roots: string[] = []
const pids = new Set<number>()

afterAll(async () => {
  for (const pid of pids) {
    try {
      process.kill(pid, "SIGKILL")
    } catch {}
  }
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })))
})

async function fixture(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-background-"))
  roots.push(root)
  await cp(FIXTURE, root, { recursive: true })
  await linkPackages(root)
  return root
}

async function hamur(root: string, ...args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  const proc = Bun.spawn([process.execPath, CLI, ...args], {
    cwd: root,
    env: process.env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { code, stdout, stderr }
}

const coded = (code: DiagnosticCode, message: string) => `${failureText(code, message)}\n`
const lockOf = async (root: string) =>
  JSON.parse(await readFile(join(root, ".hamur/dev.lock"), "utf8")) as {
    version: number
    pid: number
    url: string
    port: number
    mcp?: string
    startedAt: string
  }
const refused = (url: string) =>
  fetch(url).then(
    async (response) => (await response.body?.cancel(), false),
    () => true,
  )

describe("hamur dev --background, status, logs and stop", () => {
  let root: string

  test("--background returns with the URL and leaves a server that answers /", async () => {
    root = await fixture()
    const started = await hamur(root, "dev", root, "--background", "--port=0")
    expect(started.code).toBe(0)
    const lock = await lockOf(root)
    pids.add(lock.pid)
    expect(lock.version).toBe(1)
    expect(lock.url).toMatch(/^http:\/\/localhost:\d+\/$/)
    expect(lock.mcp).toBe(`${lock.url}_hamur/dev/mcp`)
    expect(started.stdout).toMatch(
      /^\[hamur\] Local: http:\/\/localhost:\d+\/\n\[hamur\] Dev MCP: http:\/\/localhost:\d+\/_hamur\/dev\/mcp\n\[hamur\] Log: \.hamur\/dev\.log\n$/,
    )
    expect(started.stdout).toBe(
      `[hamur] Local: ${lock.url}\n[hamur] Dev MCP: ${lock.mcp}\n[hamur] Log: .hamur/dev.log\n`,
    )
    const home = await fetch(lock.url, { headers: { accept: "text/html" } })
    expect(home.status).toBe(200)
    await home.text()
  }, 90_000)

  test("status prints running at <url> with exit 0; a second hamur dev prints already running and the first still serves", async () => {
    const lock = await lockOf(root)
    expect(await hamur(root, "dev", "status", root)).toMatchObject({ code: 0, stdout: `running at ${lock.url}\n` })
    const json = JSON.parse((await hamur(root, "dev", "status", root, "--format", "json")).stdout)
    expect(json).toMatchObject({
      schema: "hamur.dev-status/1",
      status: "ok",
      result: { state: "running", url: lock.url, pid: lock.pid },
    })
    expect(await hamur(root, "dev", root, "--port=0")).toMatchObject({
      code: 0,
      stdout: `already running at ${lock.url}\n`,
    })
    expect(await refused(lock.url)).toBe(false)
  }, 60_000)

  test("logs shows a request line; -n must be a positive integer", async () => {
    const lock = await lockOf(root)
    await (await fetch(new URL("about", lock.url), { headers: { accept: "text/html" } })).text()
    let logs = ""
    for (let tries = 0; tries < 50 && !logs.includes("/about"); tries++) {
      logs = (await hamur(root, "dev", "logs", root, "-n", "200")).stdout
      await Bun.sleep(100)
    }
    expect(logs).toContain("GET /about 200")
    expect(await hamur(root, "dev", "logs", root, "-n", "0")).toMatchObject({
      code: 2,
      stderr: coded("HAMUR_E0213", '-n must be a positive integer (got "0")'),
    })
  }, 60_000)

  test("cleanup refuses .hamur while the lock is live", async () => {
    const lock = await lockOf(root)
    const cleanup = await hamur(root, "cleanup", root)
    expect(cleanup.code).toBe(1)
    expect(cleanup.stderr).toBe(
      coded("HAMUR_E0186", `Refusing to remove .hamur: hamur dev runs there (pid ${lock.pid}); run hamur dev stop`),
    )
    expect(existsSync(join(root, ".hamur/dev.lock"))).toBe(true)
  }, 60_000)

  test("stop frees the port and removes the lock; status then prints not running with exit 1", async () => {
    const lock = await lockOf(root)
    expect(await hamur(root, "dev", "stop", root)).toMatchObject({
      code: 0,
      stdout: `stopped hamur dev (pid ${lock.pid})\n`,
    })
    expect(await refused(lock.url)).toBe(true)
    expect(existsSync(join(root, ".hamur/dev.lock"))).toBe(false)
    expect(await hamur(root, "dev", "status", root)).toMatchObject({ code: 1, stdout: "not running\n" })
    expect(await hamur(root, "dev", "stop", root)).toMatchObject({ code: 0, stdout: "not running\n" })
  }, 60_000)
})

test("stop does not signal a server that runs as process 1", async () => {
  const identity = processIdentity(1)
  if (identity === undefined) return
  const root = await fixture()
  await mkdir(join(root, ".hamur"), { recursive: true })
  const lock = { version: 1, pid: 1, startedAt: new Date().toISOString(), identity }
  await writeFile(join(root, ".hamur/dev.lock"), JSON.stringify(lock))
  expect(await hamur(root, "dev", "stop", root)).toMatchObject({
    code: 1,
    stderr: coded(
      "HAMUR_E0290",
      "hamur dev runs as process 1, which hamur dev stop does not signal; stop its container",
    ),
  })
  expect(await lockOf(root)).toMatchObject({ pid: 1 })
}, 30_000)

test("a lock whose pid is dead is stale for status, stop and the next hamur dev", async () => {
  const root = await fixture()
  const dead = Bun.spawn([process.execPath, "-e", ""])
  await dead.exited
  await Bun.write(
    join(root, ".hamur/dev.lock"),
    JSON.stringify({
      version: 1,
      pid: dead.pid,
      startedAt: new Date().toISOString(),
      url: "http://localhost:1/",
      port: 1,
    }),
  )
  expect(await hamur(root, "dev", "status", root)).toMatchObject({ code: 1, stdout: "not running\n" })
  const json = await hamur(root, "dev", "status", root, "--format", "json")
  expect(json.code).toBe(1)
  expect(JSON.parse(json.stdout)).toMatchObject({
    schema: "hamur.dev-status/1",
    status: "failed",
    exitCode: 1,
    result: { state: "not-running" },
  })
  const agent = await hamur(root, "dev", "status", root, "--format", "agent")
  expect(agent.stdout.split("\n")[0]).toBe("hamur dev status: failed. not running.")
  expect(existsSync(join(root, ".hamur/dev.lock"))).toBe(false)
}, 60_000)

test("--background with a config error prints the log lines and exits 1", async () => {
  const root = await fixture()
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: { mcp: "yes" } }));\n`,
  )
  const started = await hamur(root, "dev", root, "--background", "--port=0")
  expect(started.code).toBe(1)
  expect(started.stdout).toContain('devServer.mcp must be a boolean (got "yes")')
  expect(started.stderr).toBe(coded("HAMUR_E0210", "hamur dev exited with 1; see .hamur/dev.log"))
  expect(await hamur(root, "dev", root, "--background", "--inspect-brk")).toMatchObject({
    code: 2,
    stderr: coded("HAMUR_E0209", "--background cannot be combined with --inspect-brk"),
  })
}, 90_000)

test("hamur dev logs without a log names --background", async () => {
  const root = await fixture()
  expect(await hamur(root, "dev", "logs", root)).toMatchObject({
    code: 1,
    stderr: coded("HAMUR_E0212", "No dev log at .hamur/dev.log; start the server with hamur dev --background"),
  })
}, 30_000)

test("of two --background started together one serves, the other reports it, and the log stays the server's", async () => {
  const root = await fixture()
  const results = await Promise.all([
    hamur(root, "dev", root, "--background", "--port=0"),
    hamur(root, "dev", root, "--background", "--port=0"),
  ])
  const lock = await lockOf(root)
  pids.add(lock.pid)
  expect(results.map(({ code }) => code)).toEqual([0, 0])
  const outputs = results.map(({ stdout }) => stdout).sort()
  expect(outputs[0]).toBe(`[hamur] Local: ${lock.url}\n[hamur] Dev MCP: ${lock.mcp}\n[hamur] Log: .hamur/dev.log\n`)
  expect([`already starting (pid ${lock.pid})\n`, `already running at ${lock.url}\n`]).toContain(outputs[1]!)
  await (await fetch(new URL("about", lock.url), { headers: { accept: "text/html" } })).text()
  let logs = ""
  for (let tries = 0; tries < 50 && !logs.includes("/about"); tries++) {
    logs = (await hamur(root, "dev", "logs", root, "-n", "200")).stdout
    await Bun.sleep(100)
  }
  expect(logs).toContain("GET /about 200")
  expect(await hamur(root, "dev", "stop", root)).toMatchObject({
    code: 0,
    stdout: `stopped hamur dev (pid ${lock.pid})\n`,
  })
}, 120_000)
