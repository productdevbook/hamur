import { afterEach, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const roots: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const { port } = probe
  probe.stop(true)
  return port!
}

async function until<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  what: string,
  output: () => string,
  ms = 20_000,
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

async function start(config: string): Promise<{ base: string; output: () => string }> {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-console-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: ${config} }));\n`,
  )
  await linkPackages(root)
  const port = freePort()
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port), "--host", "127.0.0.1"], {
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
  await until(
    async () => text,
    (value) => value.includes("Local:"),
    "the dev server",
    output,
    30_000,
  )
  return { base: `http://127.0.0.1:${port}`, output }
}

async function connect(base: string): Promise<WebSocket> {
  const socket = new WebSocket(`${base.replace(/^http/, "ws")}/_hamur/reload`, { headers: { origin: base } } as never)
  await new Promise<void>((resolve, reject) => {
    socket.onopen = () => resolve()
    socket.onerror = () => reject(new Error("the reload socket did not open"))
  })
  return socket
}

const record = (level: string, text: string) => JSON.stringify({ type: "console", level, text, stack: "" })

async function logged(base: string): Promise<string[]> {
  const text = await (await fetch(`${base}/_hamur/logs?once=1`)).text()
  return text
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)) as { msg: string; bindings: { name?: string } })
    .filter((entry) => entry.bindings.name === "browser")
    .map((entry) => entry.msg)
}

const SENT = ["log", "info", "debug", "warn", "error"] as const

const CASES: Array<[string, string, string[]]> = [
  ["true", "{}", ["log", "info", "debug", "warn", "error"]],
  ['"warn"', `{ console: "warn" }`, ["warn", "error"]],
  ['"error"', `{ console: "error" }`, ["error"]],
  ["false", `{ console: false }`, []],
]

for (const [mode, config, forwarded] of CASES) {
  test(`devServer.console ${mode} prints ${forwarded.length ? forwarded.join(", ") : "no"} calls as [browser] lines and keeps them in /_hamur/logs`, async () => {
    const { base, output } = await start(config)
    const socket = await connect(base)
    for (const level of SENT) socket.send(record(level, `c874-${level}`))
    socket.send('{"type":"console","level":"error","text":1,"stack":""}')
    socket.send(JSON.stringify({ type: "console", level: "error", text: "x".repeat(70 * 1024), stack: "" }))
    socket.send("not json")
    if (forwarded.length)
      await until(
        () => logged(base),
        (lines) => lines.length >= forwarded.length,
        "the forwarded records",
        output,
      )
    else await Bun.sleep(1500)
    socket.close()
    expect(await logged(base)).toEqual(forwarded.map((level) => `${level} c874-${level}`))
    const printed = output()
    for (const level of SENT)
      expect(printed.includes(`[browser] ${level} c874-${level}`)).toBe(forwarded.includes(level))
    expect(printed).not.toContain("xxxxxxxxxx")
  }, 60_000)
}
