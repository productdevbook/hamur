import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { freePort, linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { clientBundle } from "./utils/dev.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const RUNTIME = "react/compiler-runtime"
const probe = (label: string) => `export default function Probe({ items = ["a", "b"] }: { items?: string[] }) {
  return <ul>{items.map((item) => <li key={item}>${label}-{item}</li>)}</ul>;
}
`

let root: string
let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
let base: string
let output = ""

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-react-compiler-"))
  await cp(join(import.meta.dir, "fixtures/conformance-react"), root, { recursive: true })
  await writeFile(join(root, "app/pages/compiler-probe.tsx"), probe("compiler-one"))
  const config = await Bun.file(join(root, "hamur.config.ts")).text()
  const withCompiler = config.replace(
    'framework: "react",',
    'framework: "react",\n  experimental: { reactCompiler: true },',
  )
  expect(withCompiler).not.toBe(config)
  await writeFile(join(root, "hamur.config.ts"), withCompiler)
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
  for (let i = 0; i < 400 && !output.includes("Local:"); i++) await Bun.sleep(100)
  expect(output).toContain("Local:")
}, 240_000)

afterAll(async () => {
  if (proc) await stopProcess(proc)
  await rm(root, { recursive: true, force: true })
})

test("hamur dev compiles the client code with Bun's React Compiler and renders the page on the server", async () => {
  const { source } = await clientBundle(base, "compiler-one")
  expect(source).toContain(RUNTIME)
  const html = await (await fetch(`${base}/compiler-probe`, { headers: { accept: "text/html" } })).text()
  expect(html).toContain("compiler-one-")
}, 90_000)

test("an edit still reaches the compiled client bundle and the server render", async () => {
  await writeFile(join(root, "app/pages/compiler-probe.tsx"), probe("compiler-two"))
  const { source } = await clientBundle(base, "compiler-two", 30_000)
  expect(source).toContain(RUNTIME)
  expect(source).not.toContain("compiler-one")
  const end = Date.now() + 20_000
  let html = ""
  while (Date.now() < end && !html.includes("compiler-two-")) {
    html = await (await fetch(`${base}/compiler-probe`, { headers: { accept: "text/html" } })).text()
    await Bun.sleep(100)
  }
  expect(html).toContain("compiler-two-")
}, 90_000)
