import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { freePort, linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const TEMPLATE = join(import.meta.dir, "../packages/hamur/templates/react")
const VALID = `@import "./extra.css";\nbody { color: #40342d; }\n`
const IMPORT_LAST = `body { color: #40342d; }\n@import "./extra.css";\n`
let root: string | undefined
let proc: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
let output = ""

afterAll(async () => {
  if (proc) await stopProcess(proc)
  if (root) await rm(root, { recursive: true, force: true })
})

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, ms = 30_000): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last ${JSON.stringify(last)}\n${output}`)
}

test("hamur dev links a #app stylesheet again once a page was requested while it failed to build and it is fixed", async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-css-error-"))
  await cp(TEMPLATE, root, { recursive: true })
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "app", private: true, type: "module", imports: { "#app/*": "./app/*" } }),
  )
  for (const file of ["app/pages/index.tsx", "server/hello.ts"])
    await writeFile(join(root, file), (await readFile(join(root, file), "utf8")).replaceAll("{{name}}", "app"))
  const layout = join(root, "app/layouts/default.tsx")
  await writeFile(layout, `import "#app/styles.css"\n${await readFile(layout, "utf8")}`)
  await writeFile(join(root, "app/styles.css"), VALID)
  await writeFile(join(root, "app/extra.css"), "body { background: #fff; }\n")
  await linkPackages(root)
  const port = freePort()
  const base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  void drain(proc.stdout)
  void drain(proc.stderr)
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
    40_000,
  )

  const home = async () => {
    const answer = await fetch(`${base}/`, { headers: { accept: "text/html" } })
    return { status: answer.status, html: await answer.text() }
  }
  const linked = ({ status, html }: { status: number; html: string }) =>
    status === 200 && /<link\b[^>]*rel="stylesheet"/.test(html)

  await until(home, linked, "the stylesheet link of /")

  await writeFile(join(root, "app/styles.css"), IMPORT_LAST)
  await until(home, ({ status }) => status === 500, "/ to fail while app/styles.css does not build")
  await until(
    async () => output,
    (text) => text.includes("@import rules must come before"),
    "the CSS build error",
  )

  await writeFile(join(root, "app/styles.css"), VALID)
  const page = await until(home, linked, "the stylesheet link of / after the fix", 15_000)
  const href = page.html.match(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/)?.[1]
  expect(href).toBeDefined()
  const sheet = await fetch(new URL(href!, base))
  expect(sheet.status).toBe(200)
  const css = await sheet.text()
  expect(css).toContain("#40342d")
  expect(css).toContain("#fff")

  await writeFile(join(root, "app/styles.css"), VALID.replace("#40342d", "#123456"))
  await until(
    async () => {
      const link = (await home()).html.match(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/)?.[1]
      return link ? (await fetch(new URL(link, base))).text() : ""
    },
    (text) => text.includes("#123456"),
    "the edited stylesheet",
    15_000,
  )
}, 120_000)
