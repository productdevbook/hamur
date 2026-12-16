import { afterEach, expect, test } from "bun:test"
import { symlink } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "./utils/app.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const WRANGLER = process.env.HAMUR_TEST_WRANGLER
const UNAVAILABLE =
  "[hamur] " +
  diagnostic("HAMUR_W1229", "Cloudflare bindings are not available in dev; install wrangler in the app to use them")

const apps: FakeApp[] = []
const stops: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const files = {
  "app/pages/index.ts": `export default () => "home";`,
  "/api/kv": `export default async (event) => {
  const { KV } = event.runtime.env ?? {};
  if (!KV) return { error: "event.runtime.env.KV is missing" };
  await KV.put("greeting", "merhaba");
  return { value: await KV.get("greeting"), ctx: typeof event.runtime.ctx?.waitUntil, caches: typeof event.runtime.caches?.open };
};`,
}

async function startDev(root: string): Promise<{ origin: string; log: () => string }> {
  const child = Bun.spawn([process.execPath, CLI, "dev", root, "--port", "0"], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  let log = ""
  for (const stream of [child.stdout, child.stderr]) {
    void (async () => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    })()
  }
  stops.push(async () => {
    await stopProcess(child)
  })
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    const origin = log.match(/Local: (\S+?)\/?\n/)?.[1]
    if (origin) return { origin, log: () => log }
    await Bun.sleep(50)
  }
  throw new Error(`the dev server did not start:\n${log}`)
}

const config = (extra = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare"${extra} }));`

test("without wrangler in the app, dev starts and logs once that Cloudflare bindings are not available", async () => {
  const app = await createApp(files, config())
  apps.push(app)
  const dev = await startDev(app.root)
  const answer = await (await fetch(`${dev.origin}/api/kv`)).json()
  expect(answer).toEqual({ error: "event.runtime.env.KV is missing" })
  expect(dev.log().split(UNAVAILABLE).length - 1).toBe(1)
}, 90_000)

test("cloudflare.devBindings false skips wrangler and the log line", async () => {
  const app = await createApp(files, config(", cloudflare: { devBindings: false }"))
  apps.push(app)
  const dev = await startDev(app.root)
  await fetch(`${dev.origin}/api/kv`)
  expect(dev.log()).not.toContain("Cloudflare bindings")
}, 90_000)

if (!WRANGLER) {
  test.skip("HAMUR_TEST_WRANGLER (the directory of an installed wrangler) is not set; skipping (CI installs it)", () => {})
} else {
  test("a kv_namespaces binding writes and reads event.runtime.env.KV under hamur dev", async () => {
    const app = await createApp(files, config())
    apps.push(app)
    await app.write(
      "wrangler.json",
      JSON.stringify({
        name: "kv-dev",
        compatibility_date: "2026-09-01",
        kv_namespaces: [{ binding: "KV", id: "dev-kv" }],
      }),
    )
    await symlink(WRANGLER, join(app.root, "node_modules/wrangler"))
    const dev = await startDev(app.root)
    const response = await fetch(`${dev.origin}/api/kv`)
    const answer = await response.json()
    expect(answer, `dev log:\n${dev.log()}`).toEqual({ value: "merhaba", ctx: "function", caches: "function" })
    expect(dev.log()).not.toContain(UNAVAILABLE)
  }, 120_000)
}
