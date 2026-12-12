import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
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

test("under hamur dev a file added or removed under a glob's directory rewrites the glob module within 2 s, with no restart", async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-glob-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await mkdir(join(root, "app/posts"), { recursive: true })
  await writeFile(join(root, "app/posts/a.md"), "A")
  await writeFile(join(root, "app/posts/b.md"), "B")
  await writeFile(
    join(root, "app/pages/posts.ts"),
    `const posts = import.meta.glob<string>("../posts/*.md", { query: "?raw", import: "default", eager: true });\nexport default (): string => "<main>" + Object.keys(posts).length + ":" + Object.keys(posts).join(",") + "</main>";\n`,
  )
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

  const html = async () => (await fetch(`${base}/posts`, { headers: { accept: "text/html" } })).text()
  expect(await until(html, (text) => text.includes("<main>2:"), "two entries", 20_000)).toContain(
    "2:../posts/a.md,../posts/b.md",
  )

  await writeFile(join(root, "app/posts/c.md"), "C")
  expect(await until(html, (text) => text.includes("<main>3:"), "three entries after adding c.md", 2_000)).toContain(
    "3:../posts/a.md,../posts/b.md,../posts/c.md",
  )

  await rm(join(root, "app/posts/a.md"))
  expect(await until(html, (text) => text.includes("<main>2:"), "two entries after removing a.md", 2_000)).toContain(
    "2:../posts/b.md,../posts/c.md",
  )
  expect(output).not.toContain("restarting")
}, 120_000)
