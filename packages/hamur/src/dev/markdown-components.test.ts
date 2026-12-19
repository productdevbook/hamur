import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { freePort, linkPackages } from "../../../../tests/utils/app.ts"
import { stopProcess, trackDirectory } from "../../../../tests/utils/processes.ts"
import { removeDirectory } from "../../../../tests/utils/remove.ts"

const CLI = join(import.meta.dir, "../../bin/hamur.ts")
const FIXTURE = join(import.meta.dir, "../../../../tests/fixtures/dev-server")
const ADVICE = ": add app/components/content/Alert.<ext>, or pass it in components"
const PAGE = `import { MarkdownRenderer } from "@hamur/adapter-html/markdown"

export default (): string =>
  \`<main>\${MarkdownRenderer({ value: ["root", {}, ["alert", {}, "kept"]] })}</main>\`
`
const component = (version: string) =>
  `export default ({ children = "" }: { children?: string }): string => \`<aside>${version} \${children}</aside>\`\n`

let root: string | undefined
let proc: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
let output = ""

afterAll(async () => {
  if (proc) await stopProcess(proc)
  if (root) await removeDirectory(root)
})

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

async function until(read: () => string | Promise<string>, text: string, ms: number): Promise<string> {
  const end = Date.now() + ms
  let last = ""
  while (Date.now() < end) {
    last = await Promise.resolve()
      .then(read)
      .catch(() => last)
    if (last.includes(text)) return last
    await Bun.sleep(50)
  }
  throw new Error(`Timed out waiting for ${text}; last ${last}\n${output}`)
}

test("a component file that is added, edited or removed shows in the next document with no restart, and the message of an unknown name names the file", async () => {
  root = trackDirectory(await mkdtemp(join(tmpdir(), "hamur-dev-markdown-components-")))
  await cp(FIXTURE, root, { recursive: true })
  await linkPackages(root)
  await Bun.write(join(root, "app/pages/document.ts"), PAGE)
  await Bun.write(join(root, "app/components/content/Badge.ts"), component("badge"))
  const port = freePort()
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    cwd: root,
    env: process.env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  void drain(proc.stdout)
  void drain(proc.stderr)
  await until(() => output, "Local:", 40_000)
  const html = async () =>
    (await fetch(`http://localhost:${port}/document`, { headers: { accept: "text/html" } })).text()

  expect(await until(html, "kept", 20_000)).not.toContain("<aside>")
  await until(() => output, `[markdown] no component for "alert"${ADVICE}`, 5_000)

  const file = join(root, "app/components/content/Alert.ts")
  await Bun.write(file, component("first"))
  await until(html, "<aside>first kept</aside>", 10_000)

  await Bun.write(file, component("second"))
  await until(html, "<aside>second kept</aside>", 10_000)

  await Bun.file(file).delete()
  await until(html, "<main>kept</main>", 10_000)
  expect(output).not.toContain("restarting")
}, 120_000)
