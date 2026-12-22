import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

/** Records every `securitypolicyviolation` of the page, from before its first script runs. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__csp = []; document.addEventListener("securitypolicyviolation", (event) => window.__csp.push(event.violatedDirective + " " + event.blockedURI), true);`,
  })
  return () => page.evaluate<string[]>("window.__csp")
}

browserDescribe("app.cdnURL", () => {
  describe("tests/fixtures/cdn · preview, its client output served by a second local server as the CDN, under server.csp: {}", () => {
    let root: string | undefined
    const served: string[] = []
    let cdn: ReturnType<typeof Bun.serve> | undefined
    let cdnOrigin = ""
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const target = { label: "cdn", origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      cdn = Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        async fetch(request) {
          const { pathname } = new URL(request.url)
          served.push(pathname)
          const file =
            root && pathname.startsWith("/_hamur/") ? Bun.file(join(root, ".output/public", pathname)) : undefined
          const headers = { "access-control-allow-origin": "*" }
          if (!file || !(await file.exists())) return new Response("Not found", { status: 404, headers })
          return new Response(file, { headers })
        },
      })
      cdnOrigin = `http://127.0.0.1:${cdn.port}`
      const config =
        "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "html", preset: "bun", app: { cdnURL: ' +
        JSON.stringify(`${cdnOrigin}/`) +
        " }, server: { csp: {} } }));\n"
      server = await previewFixture("cdn", "cdn", async (at) => {
        root = at
        await Bun.write(join(at, "hamur.config.ts"), config)
      })
    }, SERVER_TIMEOUT)
    afterAll(() => cdn?.stop(true))

    browserTest(
      "/ hydrates from the CDN and navigates to /about, with no request to the app origin under /_hamur/ and no CSP violation",
      target,
      async (page) => {
        const violations = await watchViolations(page)
        await page.goto("/")
        await page.waitForPage("Home", "/")
        expect(
          await page.evaluate<boolean>(
            `document.getElementById("logo").complete && document.getElementById("logo").naturalWidth > 0`,
          ),
        ).toBe(true)
        await page.click("About")
        await page.waitForPage("About", "/about")
        await page.waitForText("Hello from the read")
        await page.click("Home")
        await page.waitForPage("Home", "/")
        expect(page.documents).toHaveLength(1)
        expect(page.requests.filter((url) => url.startsWith(`${server!.origin}/_hamur/`))).toEqual([])
        expect(page.requests.some((url) => url.startsWith(`${cdnOrigin}/_hamur/`))).toBe(true)
        expect(served.filter((path) => !path.startsWith("/_hamur/"))).toEqual([])
        const manifest = (await Bun.file(join(root!, ".output/server/manifest.json")).json()) as {
          importMap: Record<string, string>
        }
        expect(served).toContain(new URL(manifest.importMap["#hamur-chunk/graph"]!).pathname)
        expect(await violations()).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })

  describe("tests/fixtures/islands-react · preview, its client output served by a second local server as the CDN", () => {
    let root: string | undefined
    let cdn: ReturnType<typeof Bun.serve> | undefined
    let cdnOrigin = ""
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const target = { label: "islands-cdn", origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      cdn = Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        async fetch(request) {
          const { pathname } = new URL(request.url)
          const file =
            root && pathname.startsWith("/_hamur/") ? Bun.file(join(root, ".output/public", pathname)) : undefined
          const headers = { "access-control-allow-origin": "*" }
          if (!file || !(await file.exists())) return new Response("Not found", { status: 404, headers })
          return new Response(file, { headers })
        },
      })
      cdnOrigin = `http://127.0.0.1:${cdn.port}`
      server = await previewFixture("islands-react", "islands-cdn", async (at) => {
        root = at
        await editFile(at, "hamur.config.ts", (source) =>
          source.replace(
            "export default defineConfig(() => ({",
            `export default defineConfig(() => ({\n  app: { cdnURL: ${JSON.stringify(`${cdnOrigin}/`)} },`,
          ),
        )
      })
    }, SERVER_TIMEOUT)
    afterAll(() => cdn?.stop(true))

    browserTest(
      "an island page's table names the CDN's URLs, and its islands hydrate from them",
      target,
      async (page) => {
        await page.gotoScriptFree("/directives")
        const table = await page.evaluate<Record<string, string>>(
          `JSON.parse(document.getElementById("__hamur_payload").textContent).chunks`,
        )
        expect(Object.keys(table).length).toBeGreaterThan(0)
        for (const url of Object.values(table)) expect(url).toStartWith(`${cdnOrigin}/_hamur/`)
        await page.waitFor(
          () =>
            page.evaluate<string | null>(
              `(() => { const button = document.getElementById("eager"); if (!button) return null; button.click(); return button.textContent; })()`,
            ),
          (text) => text !== null && !text.endsWith(" 0"),
          "the eager island to hydrate",
        )
        expect(page.requests).toContain(table["#hamur-chunk/islands/Eager"]!)
        expect(page.requests.filter((url) => url.startsWith(`${server!.origin}/_hamur/`))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
