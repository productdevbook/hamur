import { afterEach, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { clientBundle } from "./utils/dev.ts"
import { freePort, linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const REPO = join(import.meta.dir, "..")
const CLI = join(REPO, "packages/hamur/bin/hamur.ts")
const roots: string[] = []
const procs: Bun.Subprocess<"ignore", "pipe", "pipe">[] = []
let output = ""

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

test("probe: one lucide-react icon in the dev client, Bun's automatic mode only", async () => {
  output = ""
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-optimize-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/basic-react"), root, { recursive: true })
  await writeFile(
    join(root, "app/pages/index.jsx"),
    `import { Camera } from "lucide-react";\n\nexport default function Home() {\n  return <main>ICON_PAGE_MARKER<Camera /></main>;\n}\n`,
  )
  await linkPackages(root)
  const lucide = dirname(Bun.resolveSync("lucide-react/package.json", join(REPO, "tests/fixtures/vite-compat-icons")))
  await cp(lucide, join(root, "node_modules/lucide-react"), { recursive: true, dereference: true })
  const port = freePort()
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  void drain(proc.stdout)
  void drain(proc.stderr)
  const end = Date.now() + 40_000
  while (!output.includes("Local:") && Date.now() < end) await Bun.sleep(100)
  const { source } = await clientBundle(`http://localhost:${port}`, "ICON_PAGE_MARKER")
  const modules = new Set(source.match(/node_modules\/lucide-react\/[^"'\s]+\.m?js/g) ?? [])
  const icons = [...modules].filter((path) => path.includes("/icons/"))
  console.log(
    `probe: dev client lucide-react modules=${modules.size} icons=${icons.length} ${JSON.stringify([...modules])}`,
  )
  expect(icons.length).toBeGreaterThan(0)
}, 120_000)
