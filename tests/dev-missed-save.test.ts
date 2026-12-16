import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { replaceFile } from "../packages/hamur/src/server/storage/replace-file.ts"
import { freePort, linkPackages } from "./utils/app.ts"
import { clientBundle } from "./utils/dev.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const NAMES = ["slow", "one", "two", "three"]
const BUNDLE_MS = 1_500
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

const MODULE = `import { defineModule, addTransform } from "hamur/kit";

export default defineModule({
  meta: { name: "slow" },
  setup() {
    addTransform({
      name: "slow",
      target: "client",
      filter: { id: /slow\\.ts$/, code: /edited/ },
      async transform() { console.log("bundling"); await Bun.sleep(${BUNDLE_MS}); return undefined; },
    });
  },
});
`

const source = (name: string, text: string) => `export const ${name} = "${name} ${text}";\n`

test("every file saved while the client bundles reaches the bundle, with no later save", async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-missed-save-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  for (const dir of ["modules", "saved", "app/utils"]) await mkdir(join(root, dir), { recursive: true })
  await writeFile(join(root, "modules/slow.ts"), MODULE)
  await writeFile(
    join(root, "hamur.config.ts"),
    `import slow from "./modules/slow.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [slow()] }));\n`,
  )
  for (const name of NAMES) await writeFile(join(root, `app/utils/${name}.ts`), source(name, "first"))
  await writeFile(
    join(root, "app/pages/saved.ts"),
    `${NAMES.map((name) => `import { ${name} } from "../utils/${name}.ts";`).join("\n")}\nexport default (): string => "<main>" + [${NAMES.join(", ")}].join() + "</main>";\n`,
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
  const printed = async (text: string) => {
    for (const end = Date.now() + 40_000; !output.includes(text); await Bun.sleep(20))
      if (Date.now() > end) throw new Error(`Timed out waiting for ${JSON.stringify(text)}\n${output}`)
  }
  await printed("Local:")
  await clientBundle(base, "three first")

  const save = async (name: string) => {
    const contents = source(name, "edited")
    await writeFile(join(root!, "saved", name), contents)
    await replaceFile(join(root!, "saved", name), join(root!, `app/utils/${name}.ts`), contents)
  }
  await save("slow")
  await printed("bundling")
  for (const name of NAMES.slice(1)) {
    await save(name)
    await Bun.sleep(100)
  }
  for (const name of NAMES) expect((await clientBundle(base, `${name} edited`, 6_000)).source).toContain("edited")
}, 120_000)
