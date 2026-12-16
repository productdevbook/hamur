import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { clientBundle } from "./utils/dev.ts"
import { freePort, linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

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

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, ms = 20_000): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output}`)
}

const MODULE = `import { appendFileSync } from "node:fs";
import { basename, join } from "node:path";
import { defineModule, addTransform } from "hamur/kit";

const log = join(import.meta.dir, "../calls.log");
export default defineModule({
  meta: { name: "dev-transforms" },
  setup() {
    addTransform({ name: "count", transform(code, ctx) { appendFileSync(log, ctx.target + ":" + basename(ctx.id) + ":" + Bun.hash(code) + "\\n"); return undefined; } });
    addTransform({ name: "normal", filter: { id: /styled\\.ts$/ }, transform: (code) => code + "\\nglobalThis.__normalSaw = \\"normal saw " + code.includes("__A_PRE__") + "\\";" });
    addTransform({ name: "pre", enforce: "pre", filter: { id: /styled\\.ts$/, code: /__A__/ }, transform: (code) => code.replaceAll("__A__", "__A_PRE__") });
  },
});
`

const page = (text: string) => `export default (): string => "<main>${text} __A__</main>";\n`

test("under hamur dev the chain runs in order in the client and SSR builds, an edit re-runs it for that file only, and --debug logs it", async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-transforms-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import devTransforms from "./modules/dev-transforms.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [devTransforms()] }));\n`,
  )
  await mkdir(join(root, "modules"), { recursive: true })
  await writeFile(join(root, "modules/dev-transforms.ts"), MODULE)
  await writeFile(join(root, "calls.log"), "")
  await writeFile(join(root, "app/pages/styled.ts"), page("first"))
  await linkPackages(root)
  const port = freePort()
  const base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port), "--debug"], {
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

  const html = async () => (await fetch(`${base}/styled`, { headers: { accept: "text/html" } })).text()
  expect(
    await until(html, (text) => text.includes("first __A_PRE__"), "the page with the pre transform applied"),
  ).toContain("first __A_PRE__")
  const client = await clientBundle(base, "first __A_PRE__")
  expect(client.source).toContain("normal saw true")
  expect(output).toMatch(
    /\[hamur\] transforms app\/pages\/styled\.ts \(client\): .*pre \d+\.\d ms, .*normal \d+\.\d ms/,
  )
  expect(output).toMatch(/\[hamur\] transforms app\/pages\/styled\.ts \(server\): /)

  const calls = async () => (await readFile(join(root!, "calls.log"), "utf8")).split("\n").filter(Boolean)
  const before = (await calls()).length
  await writeFile(join(root, "app/pages/styled.ts"), page("second"))
  await until(html, (text) => text.includes("second __A_PRE__"), "the edited page")
  await clientBundle(base, "second __A_PRE__")
  const after = (await calls()).slice(before)
  const styled = (target: string) => after.filter((call) => call.startsWith(`${target}:styled.ts:`))
  for (const target of ["client", "server"]) {
    expect(styled(target).length).toBeGreaterThanOrEqual(1)
    expect(new Set(styled(target)).size).toBe(styled(target).length)
  }
  expect(after.filter((call) => !call.includes(":styled.ts:"))).toEqual([])
}, 120_000)
