import { afterEach, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { freePort, linkPackages } from "./utils/app.ts"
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

const LAYOUT = `export default ({ children }: { children?: string }): string => \`<div>\${children}</div>\`;\n`

const EDITOR = (title: string) =>
  `export const meta = { ssr: false, head: { title: "${title}" } };\nconst width = window.innerWidth;\nexport default (): string => \`<main>\${width}</main>\`;\n`

async function start(devServer: string): Promise<{ base: string; root: string; output: () => string }> {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-warnings-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "app/pages/slow.ts"),
    `import { read } from "hamur/app";\nconst rest = () => new Promise<object>((resolve) => setTimeout(() => resolve({}), 1200));\nexport const reads = { rest: read(rest) };\nexport default (): string => "<main><h1>Slow</h1></main>";\n`,
  )
  await mkdir(join(root, "app/layouts"), { recursive: true })
  for (const name of ["default", "wide", "admin"]) await writeFile(join(root, `app/layouts/${name}.ts`), LAYOUT)
  await writeFile(
    join(root, "app/pages/wide-page.ts"),
    `export const meta = { layout: "wide" };\nexport default (): string => "<main><h1>Wide</h1></main>";\n`,
  )
  await writeFile(join(root, "app/pages/editor.ts"), EDITOR("Editor"))
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: ${devServer} }));\n`,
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
  for (let i = 0; i < 300 && !text.includes("Local:"); i++) await Bun.sleep(100)
  expect(text).toContain("Local:")
  return { base: `http://127.0.0.1:${port}`, root, output: () => text.replace(/\x1b\[[0-9;]*m/g, "") }
}

const count = (text: string, line: string) => text.split(line).length - 1
const get = (base: string, path: string) =>
  fetch(`${base}${path}`, { headers: { accept: "text/html" } }).then((response) => response.text())

test("a read still running after devServer.slowWarning logs one line in the terminal", async () => {
  const { base, output } = await start("{ slowWarning: 300 }")
  await get(base, "/slow")
  await Bun.sleep(500)
  expect(
    count(output(), "[hamur] " + diagnostic("HAMUR_W1239", "read rest of slow is still running after 0.3 s (/slow)")),
  ).toBe(1)
}, 60_000)

test("slowWarning false logs nothing for the same read", async () => {
  const { base, output } = await start("{ slowWarning: false }")
  await get(base, "/slow")
  await Bun.sleep(500)
  expect(output()).not.toContain("is still running")
}, 60_000)

test("a layout no page, rule or default names is reported once at start, one that is named is not", async () => {
  const { base, output } = await start("{}")
  await get(base, "/slow")
  expect(count(output(), "[hamur] " + diagnostic("HAMUR_W1227", "app/layouts/admin.ts is never used"))).toBe(1)
  expect(output()).not.toContain("app/layouts/wide.ts is never used")
  expect(output()).not.toContain("app/layouts/default.ts is never used")
}, 60_000)

test("the dev client entry installs the warnings with devServer.slowWarning, 4000 by default", async () => {
  for (const [config, value] of [
    ["{}", "4000"],
    ["{ slowWarning: 750 }", "750"],
    ["{ slowWarning: false }", "false"],
  ] as const) {
    const { base, root } = await start(config)
    await get(base, "/slow")
    const expected = `installDevWarnings(installDevtoolsHook(adapter), ${value});`
    let entry = ""
    for (let i = 0; i < 100 && !entry.includes(expected); i++) {
      entry = await Bun.file(join(root, ".hamur/dev/virtual/client-entry.ts"))
        .text()
        .catch(() => "")
      if (!entry.includes(expected)) await Bun.sleep(100)
    }
    expect(entry).toContain(expected)
  }
}, 120_000)

test("a page with meta.ssr false that reads window at import answers its shell, and an edit of its title is in the next one", async () => {
  const { base, root } = await start("{}")
  const response = await fetch(`${base}/editor`, { headers: { accept: "text/html" } })
  expect(response.status).toBe(200)
  expect(await response.text()).toContain("<title>Editor</title>")
  await writeFile(join(root, "app/pages/editor.ts"), EDITOR("Draft"))
  let html = ""
  for (let i = 0; i < 100 && !html.includes("<title>Draft</title>"); i++) {
    await Bun.sleep(100)
    html = await get(base, "/editor")
  }
  expect(html).toContain("<title>Draft</title>")
}, 60_000)
