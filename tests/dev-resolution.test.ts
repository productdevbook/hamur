import { afterEach, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { clientBundle } from "./utils/dev.ts"
import { freePort, linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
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

const PAGE = `import { feature } from "bun:bundle";
import pick from "pick";

export default function Resolution(): string {
  if (feature("BETA")) console.log("BETA_BRANCH_MARKER");
  return "<main>" + pick + "</main>";
}
`

async function devClient(build: string): Promise<{ source: string; log: string }> {
  output = ""
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-resolution-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", build: ${build} }));\n`,
  )
  await writeFile(join(root, "app/pages/resolution.ts"), PAGE)
  await linkPackages(root)
  await mkdir(join(root, "node_modules/pick"), { recursive: true })
  await writeFile(
    join(root, "node_modules/pick/package.json"),
    JSON.stringify({
      name: "pick",
      version: "1.0.0",
      type: "module",
      exports: { ".": { custom: "./custom.js", default: "./default.js" } },
    }),
  )
  await writeFile(join(root, "node_modules/pick/custom.js"), `export default "PICK_CUSTOM";\n`)
  await writeFile(join(root, "node_modules/pick/default.js"), `export default "PICK_DEFAULT";\n`)
  const port = freePort()
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port), "--debug"], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  void drain(proc.stdout)
  void drain(proc.stderr)
  const base = `http://localhost:${port}`
  const end = Date.now() + 40_000
  while (!output.includes("Local:") && Date.now() < end) await Bun.sleep(100)
  const { source } = await clientBundle(base, "PICK_")
  const log = output
  await stopProcess(proc)
  return { source, log }
}

test("in the dev client conditions.client picks a package's custom export and the flag folds feature()", async () => {
  const { source: plain } = await devClient("{}")
  expect(plain).toContain("PICK_DEFAULT")
  expect(plain).not.toContain("BETA_BRANCH_MARKER")

  const { source: custom, log } = await devClient(`{ conditions: { client: ["custom"] }, features: ["BETA"] }`)
  expect(custom).toContain("PICK_CUSTOM")
  expect(custom).not.toContain("PICK_DEFAULT")
  expect(custom).toContain("BETA_BRANCH_MARKER")
  expect(log).toContain("hamur-conditions: pick")
}, 180_000)
