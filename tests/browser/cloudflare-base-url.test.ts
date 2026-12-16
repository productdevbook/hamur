import { join } from "node:path"
import { afterAll, beforeAll, expect, test } from "bun:test"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, type FakeApp } from "../utils/app.ts"
import { serveWrangler, WRANGLER } from "../utils/wrangler.ts"
import { browserDescribe, browserTest, SERVER_TIMEOUT, type Page } from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

const page = (name: string) => `import { useState } from "react";
import { Link } from "@hamur/adapter-react";

export default function Page() {
  const [count, setCount] = useState(0);
  return <><h1>${name}</h1><button onClick={() => setCount(count + 1)}>{"count " + count}</button><Link to="/">Home</Link><Link to="/live">Live</Link></>;
}`

const files = {
  "app/pages/index.tsx": page("home"),
  "app/pages/about.tsx": page("about"),
  "app/pages/live.tsx": page("live"),
  "public/robots.txt": "User-agent: *\n",
  "public/_headers": "/app/robots.txt\n  x-own: yes\n",
}

if (!WRANGLER) {
  test.skip("HAMUR_TEST_WRANGLER (the directory of an installed wrangler) is not set; skipping (CI installs it)", () => {})
} else {
  for (const preset of ["cloudflare", "cloudflare-pages", "cloudflare-static", "cloudflare-pages-static"])
    for (const routeRules of preset.endsWith("static") ? [{}] : [{}, { "/**": { cors: true } }])
      browserDescribe(`app.baseURL on the ${preset} preset with the route rules ${JSON.stringify(routeRules)}`, () => {
        let app: FakeApp
        let served: Awaited<ReturnType<typeof serveWrangler>> | undefined
        beforeAll(async () => {
          app = await createApp(
            files,
            `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react", preset: ${JSON.stringify(preset)}, app: { baseURL: "/app/" }, prerender: { routes: ["/", "/about"] }, routeRules: ${JSON.stringify(routeRules)} }));`,
          )
          await linkPackages(app.root)
          await build(await createContext({ rootDir: app.root }))
          served = await serveWrangler(app.root, preset)
        }, SERVER_TIMEOUT)
        afterAll(async () => {
          await served?.stop()
          await app?.cleanup()
        })
        const target = {
          label: `${preset}-base-url`,
          origin: () => served!.origin,
          output: () => served?.output() ?? "",
        }
        const shows = (page: Page, selector: string, value: string) =>
          page.waitFor(
            () => page.evaluate<string | undefined>(`document.querySelector(${JSON.stringify(selector)})?.textContent`),
            (found) => found === value,
            `${selector} ${value}`,
          )

        for (const [path, name] of [
          ["/app/", "home"],
          ["/app/about", "about"],
          ["/app/live", "live"],
        ] as const)
          browserTest(`${path} hydrates`, target, async (page) => {
            await page.goto(path)
            await shows(page, "h1", name)
            await page.click("count 0")
            await shows(page, "button", "count 1")
            const loaded = page.documents.length
            await page.click(name === "live" ? "Home" : "Live")
            await shows(page, "h1", name === "live" ? "home" : "live")
            expect(page.documents).toHaveLength(loaded)
            expect(page.problems()).toEqual([])
          })

        test("files answer below the base only", async () => {
          const get = (path: string) => fetch(served!.origin + path, { redirect: "manual" })
          expect((await get("/app/")).status).toBe(200)
          const file = await get("/app/robots.txt")
          expect([file.status, await file.text(), file.headers.get("x-own")]).toEqual([200, "User-agent: *\n", "yes"])
          const html = await (await get("/app/")).text()
          const script = html.match(/\/app(\/_hamur\/[^"']+\.js)/)![1]!
          const built = await get(`/app${script}`)
          expect([built.status, built.headers.get("cache-control")]).toEqual([
            200,
            "public, max-age=31536000, immutable",
          ])
          for (const path of ["/", "/robots.txt", "/about", "/about/index.html", "/_headers", "/app/_headers", script])
            expect([path, (await get(path)).status >= 400]).toEqual([path, true])
        })
      })
}
