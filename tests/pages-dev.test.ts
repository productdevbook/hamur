import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, type FakeApp } from "./utils/app.ts"
import { freePort } from "./utils/ports.ts"
import { track } from "./utils/processes.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const WRANGLER = process.env.HAMUR_TEST_WRANGLER

const apps: FakeApp[] = []
const stops: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

if (!WRANGLER) {
  test.skip("HAMUR_TEST_WRANGLER (the directory of an installed wrangler) is not set; skipping (CI installs it)", () => {})
} else {
  test("wrangler pages dev serves the cloudflare-pages output: the worker answers /, Pages serves a public file", async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, "public/robots.txt": "User-agent: *\n" },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare-pages" }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))

    const bin = (await Bun.file(join(WRANGLER, "package.json")).json()).bin
    const script = join(WRANGLER, typeof bin === "string" ? bin : bin.wrangler)
    const port = freePort()
    const child = track(
      Bun.spawn(["node", script, "pages", "dev", ".output/public", "--port", String(port), "--ip", "127.0.0.1"], {
        cwd: app.root,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" },
      }),
    )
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

    const origin = `http://127.0.0.1:${port}`
    const deadline = Date.now() + 90_000
    let home: Response | undefined
    while (Date.now() < deadline && !home) {
      home = await fetch(`${origin}/`).catch(() => undefined)
      if (!home) await Bun.sleep(250)
    }
    expect(home, `wrangler log:\n${log}`).toBeDefined()
    expect(home!.status, `wrangler log:\n${log}`).toBe(200)
    expect(await home!.text()).toContain("<h1>home</h1>")
    const file = await fetch(`${origin}/robots.txt`)
    expect(file.status, `wrangler log:\n${log}`).toBe(200)
    expect(await file.text()).toBe("User-agent: *\n")
  }, 150_000)
}
