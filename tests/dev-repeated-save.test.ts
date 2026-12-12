import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { freePort, linkPackages } from "./utils/app.ts"
import { clientBundle } from "./utils/dev.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const SAVE_EVERY_MS = 200
const ANSWER_MS = 30_000
let root: string | undefined
let proc: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
let output = ""
let saving = false

afterAll(async () => {
  saving = false
  if (proc) await stopProcess(proc)
  if (root) await rm(root, { recursive: true, force: true })
})

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

const page = (text: string) =>
  `import { gen } from "../utils/gen.ts";\nexport default (): string => "<main>${text} " + gen + "</main>";\n`

test("a page saved while another file is saved every 200 ms is answered with the save, with no page open", async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-repeated-save-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await mkdir(join(root, "app/utils"), { recursive: true })
  await writeFile(join(root, "app/utils/gen.ts"), `export const gen = "gen 0";\n`)
  await writeFile(join(root, "app/pages/busy.ts"), page("BUSY first"))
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
  for (const end = Date.now() + 40_000; !output.includes("Local:"); await Bun.sleep(20))
    if (Date.now() > end) throw new Error(`Timed out waiting for Local:\n${output}`)
  await clientBundle(base, "gen 0")

  saving = true
  const saves = (async () => {
    for (let n = 1; saving; n++) {
      await writeFile(join(root!, "app/utils/gen.ts"), `export const gen = "gen ${n}";\n`)
      await Bun.sleep(SAVE_EVERY_MS)
    }
  })()
  try {
    await Bun.sleep(1_000)
    await writeFile(join(root, "app/pages/busy.ts"), page("BUSY second"))
    const started = Date.now()
    let html = ""
    while (!html.includes("BUSY second") && Date.now() - started < ANSWER_MS) {
      html = await fetch(`${base}/busy`, { signal: AbortSignal.timeout(ANSWER_MS) }).then(
        (response) => response.text(),
        (error: Error) => error.message,
      )
    }
    expect(html, output).toContain("BUSY second")
  } finally {
    saving = false
    await saves
  }
}, 120_000)
