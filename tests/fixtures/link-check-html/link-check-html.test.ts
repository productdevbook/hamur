import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages, buildFixture } from "../../utils/app.ts"
import { freePort } from "../../utils/ports.ts"
import { cliEnv } from "../../utils/cli-env.ts"
import { stopProcess } from "../../utils/processes.ts"

const CLI = join(import.meta.dir, "../../../packages/hamur/bin/hamur.ts")
const MESSAGE = "matches no page or server route"
let root: string
let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
let base: string
let output = ""

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

async function until(done: () => boolean, what: string, ms = 20_000): Promise<void> {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (done()) return
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}\n${output}`)
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-link-check-"))
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  const port = freePort()
  base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  void drain(proc.stdout)
  void drain(proc.stderr)
  await until(() => output.includes("Local:"), "the dev server")
}, 60_000)

afterAll(async () => {
  if (proc) await stopProcess(proc)
  await rm(root, { recursive: true, force: true })
})

test("hamur dev prints the warning for a typo link and a dynamic one once over two renders, and none for an answered or external link", async () => {
  for (let render = 0; render < 2; render++) {
    const html = await (await fetch(`${base}/`, { headers: { accept: "text/html" } })).text()
    expect(html).toContain("<p>Link check home</p>")
  }
  const typo = `Link to "/abuot" ${MESSAGE} (rendered by app/pages/index.ts)`
  await until(() => output.includes(typo), "the warning")
  await Bun.sleep(300)
  expect(output.split(typo).length - 1).toBe(1)
  expect(output.split(`Link to "/missing-2" ${MESSAGE} (rendered by app/pages/index.ts)`).length - 1).toBe(1)
  for (const answered of ['"/about"', '"/note.txt"', '"/skipped"', "example.com"])
    expect(output).not.toContain(`Link to ${answered} ${MESSAGE}`)
})

test("a production build of the same fixture holds neither the message nor the check in its public files", async () => {
  const fixture = await buildFixture("link-check-html")
  try {
    const dir = join(fixture.root, ".output/public")
    const files = (await readdir(dir, { recursive: true })).filter(
      (file) => file.endsWith(".js") || file.endsWith(".html"),
    )
    expect(files.some((file) => file.endsWith(".js"))).toBe(true)
    for (const file of files) {
      const text = await readFile(join(dir, file), "utf8")
      expect(text.includes(MESSAGE), `message in ${file}`).toBe(false)
      expect(text.includes("hamur.invalid"), `check in ${file}`).toBe(false)
    }
  } finally {
    await fixture.close()
  }
}, 120_000)
