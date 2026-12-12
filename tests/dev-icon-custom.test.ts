import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm, unlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { freePort, linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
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

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, ms: number): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(50)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output}`)
}

test("a file added, changed and removed under a custom collection's dir shows in the next render without a restart", async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-icon-custom-"))
  await cp(join(import.meta.dir, "fixtures/icon-custom"), root, {
    recursive: true,
    filter: (source) => !source.endsWith(".test.ts"),
  })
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

  const html = async () => (await fetch(`${base}/`, { headers: { accept: "text/html" } })).text()
  const added = (text: string) => text.match(/<svg[^>]*data-hamur-icon="brand:added"[^>]*>.*?<\/svg>/)?.[0] ?? ""
  expect(
    await until(html, (text) => text.includes('data-hamur-icon="brand:logo"'), "the first page", 20_000),
  ).toContain("M1 2h3")
  expect(added(await html())).not.toContain("<path")

  const file = join(root, "app/assets/icons/added.svg")
  await writeFile(file, '<svg viewBox="0 0 24 24"><path d="M9 9h1"/></svg>')
  expect(added(await until(html, (text) => added(text).includes("M9 9h1"), "the added icon", 20_000))).toContain(
    '<path d="M9 9h1"></path>',
  )

  await writeFile(file, '<svg viewBox="0 0 24 24"><path d="M8 8h2"/></svg>')
  await until(html, (text) => added(text).includes("M8 8h2"), "the changed icon", 20_000)

  await unlink(file)
  await until(html, (text) => !added(text).includes("<path"), "the removed icon", 20_000)
  expect(output).not.toContain("restarting")
}, 180_000)
