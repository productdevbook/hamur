import { afterEach, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { freePort, linkPackages } from "./utils/app.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const roots: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

const MARKUP = "<section><h1>No outlet</h1></section>"
const JSX = `export default function NoOutlet() {\n  return <section><h1>No outlet</h1></section>;\n}\n`
const LIBRARIES: Array<[string, string, string]> = [
  ["html", "ts", `export default (): string => "${MARKUP}";\n`],
  ["react", "tsx", JSX],
  ["preact", "tsx", JSX],
  ["solid", "tsx", JSX],
  ["vue", "vue", `<template>${MARKUP}</template>\n`],
  ["svelte", "svelte", `${MARKUP}\n`],
]

const LINE =
  "[hamur] " + diagnostic("HAMUR_W1238", `Route "nooutlet" rendered no Outlet; "nooutlet-child" is not shown`)

for (const [library, extension, source] of LIBRARIES) {
  test(`${library}: a parent route that renders no Outlet while its child matched logs one line in the terminal`, async () => {
    const root = await mkdtemp(join(tmpdir(), `hamur-dev-outlet-${library}-`))
    roots.push(root)
    await cp(join(import.meta.dir, `fixtures/conformance-${library}`), root, {
      recursive: true,
      filter: (path) => !/(^|[\\/])(node_modules|\.output|\.hamur)$/.test(path),
    })
    await mkdir(join(root, "app/pages/nooutlet"), { recursive: true })
    await writeFile(join(root, `app/pages/nooutlet.${extension}`), source)
    await writeFile(join(root, `app/pages/nooutlet/child.${extension}`), source)
    await linkPackages(root)
    const port = freePort()
    const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port), "--host", "127.0.0.1"], {
      env: cliEnv(),
      cwd: root,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    procs.push(proc)
    let output = ""
    const decoder = new TextDecoder()
    for (const stream of [proc.stdout, proc.stderr]) {
      void (async () => {
        for await (const chunk of stream) output += decoder.decode(chunk)
      })()
    }
    for (let i = 0; i < 600 && !output.includes("Local:"); i++) await Bun.sleep(100)
    expect(output).toContain("Local:")

    const base = `http://127.0.0.1:${port}`
    const get = async (path: string) => (await fetch(`${base}${path}`, { headers: { accept: "text/html" } })).text()
    await get("/nested/child")
    await get("/nooutlet/child")
    await get("/nooutlet/child")
    for (let i = 0; i < 100 && !output.includes(LINE); i++) await Bun.sleep(100)
    await Bun.sleep(300)
    const printed = output.replace(/\x1b\[[0-9;]*m/g, "")
    if (!printed.includes(LINE)) console.log(`[windows-dev] outlet ${library}: ${printed.slice(-4000)}`)
    expect(printed.split(LINE).length - 1).toBe(1)
    expect(printed).not.toContain(`Route "nested" rendered no Outlet`)
  }, 120_000)
}
