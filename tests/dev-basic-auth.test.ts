import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const CHALLENGE = 'Basic realm="Hamur", charset="UTF-8"'
const basic = (credentials: string) => `Basic ${Buffer.from(credentials).toString("base64")}`
let root: string
let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
let base: string
let output = ""

function freePort(): number {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const { port } = probe
  probe.stop(true)
  return port!
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-basic-auth-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await mkdir(join(root, "public/admin"), { recursive: true })
  await writeFile(join(root, "public/admin/secret.txt"), "secret file")
  await writeFile(join(root, "public/open.txt"), "open file")
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { env } from "hamur";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", routeRules: { "/admin/**": { basicAuth: { username: "admin", password: env("ADMIN_PASSWORD") } } } }));\n`,
  )
  await writeFile(
    join(root, "app/env.ts"),
    `import { defineEnv } from "hamur";\nexport default defineEnv({ ADMIN_PASSWORD: {} });\n`,
  )
  await linkPackages(root)
  const port = freePort()
  base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    cwd: root,
    env: { ...process.env, ADMIN_PASSWORD: "s3cret" },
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

test("a public/ file under a basicAuth rule needs the credentials in hamur dev too", async () => {
  const refused = await fetch(`${base}/admin/secret.txt`)
  expect([refused.status, refused.headers.get("www-authenticate")]).toEqual([401, CHALLENGE])
  expect(await refused.text()).not.toContain("secret file")
  expect((await fetch(`${base}/admin/secret.txt`, { headers: { authorization: basic("admin:wrong") } })).status).toBe(
    401,
  )
  const allowed = await fetch(`${base}/admin/secret.txt`, { headers: { authorization: basic("admin:s3cret") } })
  expect([allowed.status, await allowed.text()]).toEqual([200, "secret file"])
})

test("a public/ file outside the rule is served as before, and dev prints no warning for the rule", async () => {
  expect(await (await fetch(`${base}/open.txt`)).text()).toBe("open file")
  expect(output).not.toMatch(/basicAuth/)
})
