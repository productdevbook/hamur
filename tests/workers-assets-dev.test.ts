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

interface Served {
  get(path: string): Promise<Response>
  log(): string
}

/** Builds a fixture with a prerendered /about for `preset` and runs `wrangler dev --config .output/wrangler.json` on it. */
async function serve(preset: string, trailingSlash: string, wrangler?: Record<string, unknown>): Promise<Served> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
    },
    "import { defineConfig } from " +
      DEFINE_CONFIG +
      "\nexport default defineConfig(() => ({ framework: 'fake', preset: " +
      JSON.stringify(preset) +
      ", app: { trailingSlash: " +
      JSON.stringify(trailingSlash) +
      " }, prerender: { routes: ['/', '/about'] } }));",
  )
  apps.push(app)
  if (wrangler) await app.write("wrangler.jsonc", JSON.stringify(wrangler))
  const warn = console.warn
  console.warn = () => {}
  try {
    await build(await createContext({ rootDir: app.root }))
  } finally {
    console.warn = warn
  }

  const bin = (await Bun.file(join(WRANGLER!, "package.json")).json()).bin
  const script = join(WRANGLER!, typeof bin === "string" ? bin : bin.wrangler)
  const port = freePort()
  const child = track(
    Bun.spawn(
      ["node", script, "dev", "--config", ".output/wrangler.json", "--port", String(port), "--ip", "127.0.0.1"],
      {
        cwd: app.root,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" },
      },
    ),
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
  const get = (path: string) => fetch(origin + path, { redirect: "manual" })
  const deadline = Date.now() + 90_000
  let up = false
  while (Date.now() < deadline && !up) {
    up = await get("/about").then(
      () => true,
      () => false,
    )
    if (!up) await Bun.sleep(250)
  }
  expect(up, `wrangler log:\n${log}`).toBe(true)
  return { get, log: () => log }
}

const location = (response: Response, origin: string) =>
  new URL(response.headers.get("location") ?? "", origin).pathname

if (!WRANGLER) {
  test.skip("HAMUR_TEST_WRANGLER (the directory of an installed wrangler) is not set; skipping (CI installs it)", () => {})
} else {
  for (const preset of ["cloudflare-static", "cloudflare"]) {
    test(`${preset} with trailingSlash "ignore" answers /about with 200 and redirects /about/ to /about`, async () => {
      const served = await serve(preset, "ignore")
      const page = await served.get("/about")
      expect(page.status, served.log()).toBe(200)
      expect(page.headers.get("location")).toBeNull()
      expect(await page.text()).toContain("<h1>about</h1>")

      const slash = await served.get("/about/")
      expect(slash.status, served.log()).toBe(307)
      expect(location(slash, "http://x"), served.log()).toBe("/about")
      const followed = await served.get(location(slash, "http://x"))
      expect(followed.status, served.log()).toBe(200)
      expect(await followed.text()).toContain("<h1>about</h1>")
    }, 150_000)

    test(`${preset} with trailingSlash "always" answers /about/ with 200 and redirects /about to /about/`, async () => {
      const served = await serve(preset, "always")
      const page = await served.get("/about/")
      expect(page.status, served.log()).toBe(200)
      expect(page.headers.get("location")).toBeNull()
      expect(await page.text()).toContain("<h1>about</h1>")

      const bare = await served.get("/about")
      // Hamur's own "always" rule (a 308 in `_redirects`) answers before Cloudflare's 307 does
      expect(bare.status, served.log()).toBe(308)
      expect(location(bare, "http://x"), served.log()).toBe("/about/")
      const followed = await served.get(location(bare, "http://x"))
      expect(followed.status, served.log()).toBe(200)
      expect(await followed.text()).toContain("<h1>about</h1>")
    }, 150_000)
  }

  test(`control, the app's own "auto-trailing-slash" makes /about answer 307 to /about/, so the test would see the bug`, async () => {
    const served = await serve("cloudflare-static", "ignore", { assets: { html_handling: "auto-trailing-slash" } })
    const page = await served.get("/about")
    expect(page.status, served.log()).toBe(307)
    expect(location(page, "http://x"), served.log()).toBe("/about/")
    expect((await served.get("/about/")).status, served.log()).toBe(200)
  }, 150_000)
}
