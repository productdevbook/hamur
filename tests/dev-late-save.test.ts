import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, realpath, rename, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { freePort, linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const BUILD_MS = 3_000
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
      target: "server",
      filter: { id: /one\\.ts$/, code: /edited/ },
      async transform() { console.log("building one"); await Bun.sleep(${BUILD_MS}); return undefined; },
    });
  },
});
`

const source = (name: string, text: string) => `export const ${name} = "${name} ${text}";\n`
const page = (name: string) =>
  `import { ${name} } from "../utils/${name}.ts";\nexport default (): string => "<main>" + ${name} + "</main>";\n`

test("a page waits for a save the watcher has not reported, while another page's save is still building", async () => {
  root = await mkdtemp(join(await realpath(tmpdir()), "hamur-dev-late-save-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  for (const dir of ["modules", "app/utils"]) await mkdir(join(root, dir), { recursive: true })
  await writeFile(join(root, "modules/slow.ts"), MODULE)
  // Polled once a minute, the watcher reports no save while the test runs: only the requests' own scan finds them.
  await writeFile(
    join(root, "hamur.config.ts"),
    `import slow from "./modules/slow.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [slow()], devServer: { watch: { poll: 60_000 } } }));\n`,
  )
  for (const name of ["one", "two"]) {
    await writeFile(join(root, `app/utils/${name}.ts`), source(name, "first"))
    await writeFile(join(root, `app/pages/${name}.ts`), page(name))
  }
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
  expect(await (await fetch(`${base}/one`)).text()).toContain("one first")
  expect(await (await fetch(`${base}/two`)).text()).toContain("two first")

  await writeFile(join(root, "app/utils/one.ts"), source("one", "edited"))
  const one = fetch(`${base}/one`).then((response) => response.text())
  await printed("building one")
  const two = join(root, "app/utils/two.ts")
  await writeFile(two + ".tmp", source("two", "edited"))
  await rename(two + ".tmp", two)
  const pages = await Promise.all(Array.from({ length: 8 }, async () => (await fetch(`${base}/two`)).text()))
  for (const html of pages) expect(html).toContain("two edited")
  expect(await one).toContain("one edited")
}, 120_000)
