import { afterEach, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"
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

async function start(config: string): Promise<{ base: string; root: string; output: () => string }> {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-hydration-"))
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
  return { base: `http://127.0.0.1:${port}`, root, output }
}

async function connect(base: string): Promise<WebSocket> {
  const socket = new WebSocket(`${base.replace(/^http/, "ws")}/_hamur/reload`, { headers: { origin: base } } as never)
  await new Promise<void>((resolve, reject) => {
    socket.onopen = () => resolve()
    socket.onerror = () => reject(new Error("the reload socket did not open"))
  })
  return socket
}

const REPORT = {
  type: "hydration",
  component: "Clock",
  path: "#__hamur > main > p",
  server: "<p>1</p>",
  client: "<p>2</p>",
  route: "clock",
}
const LINE = "[hamur] " + diagnostic("HAMUR_W1241", "hydration mismatch in Clock at #__hamur > main > p (clock)")

const CASES: Array<[string, string, "overlay" | "console" | false]> = [
  ['"overlay" (the default)', "{}", "overlay"],
  ['"console"', `{ hydrationMismatch: "console" }`, "console"],
  ["false", `{ hydrationMismatch: false }`, false],
]

for (const [name, config, mode] of CASES) {
  test(`devServer.hydrationMismatch ${name} ${mode === false ? "installs no reporter and prints nothing" : "installs the reporter with its mode and prints each report once"}`, async () => {
    const { base, root, output } = await start(config)
    await (await fetch(`${base}/`)).text()
    const entry = await until(
      () => Bun.file(join(root, ".hamur/dev/virtual/client-entry.ts")).text(),
      (text) => text.includes("installDevtoolsHook"),
      "the dev client entry",
      output,
    )
    if (mode === false) expect(entry).not.toContain("installHydrationReport")
    else expect(entry).toContain(`installHydrationReport(${JSON.stringify(mode)}, `)

    const socket = await connect(base)
    socket.send(JSON.stringify(REPORT))
    socket.send(JSON.stringify(REPORT))
    socket.send(JSON.stringify({ ...REPORT, component: 1 }))
    if (mode === false) await Bun.sleep(1500)
    else
      await until(
        async () => output(),
        (text) => text.includes(LINE),
        "the terminal line",
        output,
      )
    socket.close()
    expect(output().split(LINE).length - 1).toBe(mode === false ? 0 : 1)
  }, 60_000)
}
