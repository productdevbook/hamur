import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../utils/app.ts"
import { browserDescribe, browserTest, SERVER_TIMEOUT } from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

const files = {
  "app/pages/index.tsx": `export default function Home() {
  return <><h1>home</h1><a href="/admin/acme">to acme</a><a href="/admin/unlisted">to unlisted</a></>;
}`,
  "app/pages/admin/[customer].tsx": `import { useRoute } from "@hamur/adapter-react";
export default function Customer() { return <h1>{"customer " + useRoute().params.customer}</h1>; }`,
  "app/pages/admin/[customer].load.ts": `export const entries = () => [{ customer: "acme" }];
export const dynamicParams = false;`,
}

const config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react", preset: "bun", routeRules: {
  "/admin/**": { basicAuth: { username: "a", password: "pw" } },
} }));`

browserDescribe("a dynamicParams = false page behind basicAuth", () => {
  let app: FakeApp
  let served: Awaited<ReturnType<typeof serveOutput>>
  beforeAll(async () => {
    app = await createApp(files, config)
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    served = await serveOutput(app.root, "bun")
  }, SERVER_TIMEOUT)
  afterAll(async () => {
    await served?.stop()
    await app?.cleanup()
  })

  browserTest(
    "a link to a listed customer shows the page and one to an unlisted customer the 404, each as a document",
    { label: "guarded-params", origin: () => served.origin },
    async (page) => {
      await page.goto("/")
      // The browser keeps the credentials for the links; in the page's own address they would forbid history.replaceState().
      const signedIn = await page.evaluate<number>(`new Promise((resolve) => {
        const request = new XMLHttpRequest();
        request.open("GET", "/admin/acme", true, "a", "pw");
        request.onloadend = () => resolve(request.status);
        request.send();
      })`)
      expect(signedIn).toBe(200)
      for (const [link, shown] of [
        ["to acme", "customer acme"],
        ["to unlisted", "Page Not Found: /admin/unlisted"],
      ] as const) {
        await page.goto("/")
        const before = page.documents.length
        await page.click(link)
        await page.waitFor(
          () => page.evaluate<string>("document.body?.innerText ?? ''"),
          (text) => text.includes(shown),
          shown,
        )
        expect(page.documents).toHaveLength(before + 1)
      }
      expect(page.requests.filter((url) => url.includes("/params/"))).toEqual([])
    },
  )
})
