import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
let root: string
let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
let base: string
let output = ""

function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const { port } = probe
  probe.stop(true)
  return port!
}

const rules = {
  "/api/**": { ipRestriction: { allow: ["127.0.0.1"] } },
  "/about": { ipRestriction: { allow: ["192.0.2.0/24"] } },
  "/admin/**": { ipRestriction: { allow: ["127.0.0.1"] } },
  "/secret/**": { ipRestriction: { deny: ["127.0.0.0/8"] } },
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-ip-restriction-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await mkdir(join(root, "public/admin"), { recursive: true })
  await mkdir(join(root, "public/secret"), { recursive: true })
  await writeFile(join(root, "public/admin/file.txt"), "admin file")
  await writeFile(join(root, "public/secret/file.txt"), "secret file")
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", routeRules: ${JSON.stringify(rules)} }));\n`,
  )
  await linkPackages(root)
  const port = freePort()
  base = `http://127.0.0.1:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port), "--host", "127.0.0.1"], {
    cwd: root,
    env: { ...process.env },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  const end = Date.now() + 20_000
  while (!output.includes("Local:")) {
    if (Date.now() > end) throw new Error(`the dev server did not start\n${output}`)
    await Bun.sleep(100)
  }
}, 30_000)

afterAll(async () => {
  if (proc) await stopProcess(proc)
  await rm(root, { recursive: true, force: true })
})

test("hamur dev passes the socket address to the handler: an allow: ['127.0.0.1'] rule passes a local request", async () => {
  const answer = await fetch(`${base}/api/hello`)
  expect([answer.status, await answer.json()]).toEqual([200, { hello: "route-1" }])
  expect((await fetch(`${base}/about`, { headers: { accept: "text/html" } })).status).toBe(403)
  expect(output).not.toMatch(/ipRestriction/)
})

test("a public/ file under an ipRestriction rule is checked in hamur dev too", async () => {
  const allowed = await fetch(`${base}/admin/file.txt`)
  expect([allowed.status, await allowed.text()]).toEqual([200, "admin file"])
  const refused = await fetch(`${base}/secret/file.txt`)
  expect(refused.status).toBe(403)
  expect(await refused.text()).not.toContain("secret file")
})
