import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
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
  root = await mkdtemp(join(tmpdir(), "hamur-dev-cors-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", routeRules: { "/api/**": { cors: { origin: "https://app.test" } } } }));\n`,
  )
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

test("the cors route rule applies in hamur dev: preflight and the allow header on a server route", async () => {
  const preflight = await fetch(`${base}/api/hello`, {
    method: "OPTIONS",
    headers: { origin: "https://app.test", "access-control-request-method": "POST" },
  })
  expect(preflight.status).toBe(204)
  expect(preflight.headers.get("access-control-allow-origin")).toBe("https://app.test")
  const response = await fetch(`${base}/api/hello`, { headers: { origin: "https://app.test" } })
  expect(await response.json()).toEqual({ hello: "route-1" })
  expect(response.headers.get("access-control-allow-origin")).toBe("https://app.test")
  expect(response.headers.get("vary")).toBe("Origin")
  const other = await fetch(`${base}/api/hello`, { headers: { origin: "https://evil.test" } })
  expect(other.headers.get("access-control-allow-origin")).toBeNull()
})
