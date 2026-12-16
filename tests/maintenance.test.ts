import { afterAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp, type ServedOutput } from "./utils/app.ts"
import { findWorkerd, serveWorkerd } from "./utils/workerd.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const bin = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const SECRET = "k2Hq9-preview-gate"
const TOKEN = "m".repeat(40)
const KEY = Buffer.alloc(32, 9).toString("base64url")
const PAGE = { "app/pages/index.ts": `export default () => "<h1>home</h1>";` }
const ENV = `import { defineEnv } from "hamur";\nexport default defineEnv({ TASKS_TOKEN: {} });\n`

async function hamur(args: string[], env: Record<string, string> = {}) {
  const { NODE_ENV: _node, ...rest } = process.env
  const proc = Bun.spawn([process.execPath, bin, ...args], {
    env: { ...rest, NO_COLOR: "1", ...env } as Record<string, string>,
    stdout: "pipe",
    stderr: "pipe",
  })
  const timer = setTimeout(() => proc.kill("SIGKILL"), 90_000)
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  clearTimeout(timer)
  return { stdout, stderr, code }
}

async function statusIs(url: string, status: number, init?: RequestInit): Promise<Response> {
  const end = Date.now() + 15_000
  for (;;) {
    const response = await fetch(url, { redirect: "manual", ...init })
    if (response.status === status || Date.now() > end) return response
    await response.body?.cancel()
    await Bun.sleep(250)
  }
}

const cleanups: Array<() => Promise<unknown>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

async function built(files: Record<string, string>, config: string, link = false): Promise<FakeApp> {
  const app = await createApp(files, config)
  cleanups.push(() => app.cleanup())
  if (link) await linkPackages(app.root)
  return app
}

for (const runtime of ["bun", "node"] as const) {
  describe(`hamur down and hamur up against the ${runtime} build, in process`, () => {
    test("the server answers 503 after hamur down, lets the secret path in, and answers 200 after hamur up", async () => {
      const data = await mkdtemp(join(tmpdir(), "hamur-maintenance-"))
      cleanups.push(() => rm(data, { recursive: true, force: true }))
      const app = await built(
        PAGE,
        `import { fs } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(runtime)}, storage: { data: fs({ base: ${JSON.stringify(data)} }) }, server: { maintenance: true } }));`,
      )
      await build(await createContext({ rootDir: app.root }))
      const served: ServedOutput = await serveOutput(app.root, runtime, { HAMUR_KEY: KEY })
      cleanups.push(() => served.stop())
      expect((await fetch(`${served.origin}/`)).status).toBe(200)

      const down = await hamur([
        "down",
        app.root,
        "--secret",
        SECRET,
        "--retry-after",
        "600",
        "--message",
        "Back at 14:00 UTC",
        "--allow",
        "203.0.113.7",
      ])
      expect([down.code, down.stdout.trim()], down.stderr).toEqual([0, "Maintenance mode is on"])
      const refused = await statusIs(`${served.origin}/`, 503, { headers: { accept: "text/html" } })
      expect([refused.status, refused.headers.get("retry-after"), refused.headers.get("cache-control")]).toEqual([
        503,
        "600",
        "no-store",
      ])
      expect(await refused.text()).toContain("Back at 14:00 UTC")
      const entry = await fetch(`${served.origin}/${SECRET}`, { redirect: "manual" })
      expect([entry.status, entry.headers.get("location")]).toEqual([302, "/"])
      const pair = entry.headers.get("set-cookie")!.split(";")[0]!
      expect((await fetch(`${served.origin}/`, { headers: { cookie: pair } })).status).toBe(200)

      const up = await hamur(["up", app.root])
      expect([up.code, up.stdout.trim()], up.stderr).toEqual([0, "Maintenance mode is off"])
      expect((await statusIs(`${served.origin}/`, 200)).status).toBe(200)
    }, 180_000)
  })
}

describe("the errors of hamur down", () => {
  test("without server.maintenance, with a bad secret, and with --url and no token", async () => {
    const app = await built(
      PAGE,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
    )
    const off = await hamur(["down", app.root])
    expect([off.code, off.stderr]).toEqual([
      1,
      expect.stringContaining(
        "error: HAMUR_E0223 hamur down needs server.maintenance in hamur.config.ts; the built server does not read the flag otherwise",
      ),
    ])
    const secret = await hamur(["down", app.root, "--secret", "short"])
    expect(secret.stderr).toContain(
      "error: HAMUR_E0224 hamur down --secret must be 16 to 128 characters of A-Z, a-z, 0-9, - and _",
    )
    const enabled = await built(
      { ...PAGE, "app/env.ts": ENV },
      `import { env } from "hamur";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { maintenance: true }, tasks: { http: { token: env("TASKS_TOKEN") } } }));`,
    )
    const { TASKS_TOKEN: _token, ...without } = process.env
    const url = await hamur(["down", enabled.root, "--url", "http://127.0.0.1:1"], without as Record<string, string>)
    expect(url.stderr).toContain(
      'error: HAMUR_E0225 hamur down --url needs the token: tasks.http.token reads env "TASKS_TOKEN", which is not set here',
    )
  }, 120_000)

  test("without --url, an in-memory mount is refused", async () => {
    const app = await built(
      PAGE,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { maintenance: true } }));`,
    )
    for (const command of ["down", "up"]) {
      const result = await hamur([command, app.root])
      expect([result.code, result.stdout]).toEqual([1, ""])
      expect(result.stderr).toContain(
        `error: HAMUR_E0227 hamur ${command} needs a shared storage mount: storage "data" is in memory, so the running server would not see the flag; set storage.data to a shared driver or pass --url`,
      )
    }
  }, 120_000)

  test("a server/tasks/hamur/ file fails the build", async () => {
    const app = await built(
      {
        ...PAGE,
        "server/tasks/hamur/down.ts": `import { defineTask } from "hamur/server";\nexport default defineTask({ run: () => 1 });\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
      true,
    )
    await expect(createContext({ rootDir: app.root })).rejects.toThrow(
      `server/tasks/hamur/down.ts: HAMUR_E1254 task names starting "hamur:" are Hamur's own`,
    )
  }, 60_000)
})

describe("the build per preset", () => {
  const maintenance = (preset: string, storage = "") =>
    `import { cloudflareKV } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, ${storage} server: { maintenance: true } }));`

  test("vercel, netlify and cloudflare with the in-memory data mount, and static, fail the build", async () => {
    for (const preset of ["vercel", "netlify", "cloudflare"]) {
      const app = await built(PAGE, maintenance(preset))
      await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
        `server.maintenance needs a shared storage mount on the ${preset} preset; storage "data" is in memory there; set storage.data or server.maintenance.storage`,
      )
    }
    const app = await built(PAGE, maintenance("static"))
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      "server.maintenance needs a server; the static preset serves files only",
    )
  }, 120_000)

  test("a cloudflare build with a KV data mount builds", async () => {
    const app = await built(PAGE, maintenance("cloudflare", `storage: { data: cloudflareKV({ binding: "DATA" }) },`))
    await build(await createContext({ rootDir: app.root }))
  }, 120_000)
})

if (!findWorkerd()) {
  test.skip("workerd not found; skipping (CI installs it)", () => {})
} else {
  describe("a cloudflare build with a KV data mount in workerd, through --url", () => {
    test("hamur down --url refuses the app, the bypass lets the secret holder in, hamur up --url reopens it", async () => {
      const app = await built(
        { ...PAGE, "app/env.ts": ENV },
        `import { env } from "hamur";\nimport { cloudflareKV } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", cloudflare: { bindings: { DATA: { id: "test" } } }, storage: { data: cloudflareKV({ binding: "DATA" }) }, server: { maintenance: true, health: true }, tasks: { http: { token: env("TASKS_TOKEN") } } }));`,
        true,
      )
      await build(await createContext({ rootDir: app.root }))
      const savedKey = process.env.HAMUR_KEY
      process.env.HAMUR_KEY = KEY
      const served = await serveWorkerd(app.root, { TASKS_TOKEN: TOKEN })
      if (savedKey === undefined) delete process.env.HAMUR_KEY
      else process.env.HAMUR_KEY = savedKey
      cleanups.push(() => served.stop())
      const env = { TASKS_TOKEN: TOKEN }
      expect((await fetch(`${served.origin}/`)).status).toBe(200)

      const down = await hamur(
        ["down", app.root, "--url", served.origin, "--secret", SECRET, "--retry-after", "60"],
        env,
      )
      expect([down.code, down.stdout.trim()], down.stderr).toEqual([0, "Maintenance mode is on"])
      const refused = await statusIs(`${served.origin}/`, 503)
      expect([refused.status, refused.headers.get("retry-after")]).toEqual([503, "60"])
      expect((await fetch(`${served.origin}/_hamur/health`)).status).toBe(200)
      const entry = await fetch(`${served.origin}/${SECRET}`, { redirect: "manual" })
      expect(entry.status).toBe(302)
      const pair = entry.headers.get("set-cookie")!.split(";")[0]!
      expect((await fetch(`${served.origin}/`, { headers: { cookie: pair } })).status).toBe(200)

      const up = await hamur(["up", app.root, "--url", served.origin], env)
      expect([up.code, up.stdout.trim()], up.stderr).toEqual([0, "Maintenance mode is off"])
      expect((await statusIs(`${served.origin}/`, 200)).status).toBe(200)
    }, 180_000)
  })
}
