import { beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, eachPreview, preview, type Page } from "./runner.ts"

interface K49Entry {
  stage?: string
  reload?: boolean
  error?: number
}

const CHUNK_FAILED = "503 A part of the app failed to load. Reload the page to try again."

const k49 = (page: Page) => page.evaluate<K49Entry[]>(`JSON.parse(sessionStorage.getItem("k49") ?? "[]")`)
const chunkErrors = async (page: Page) => (await k49(page)).filter((entry) => entry.stage !== undefined)
const documentPaths = (page: Page, from: number) => page.documents.slice(from).map((url) => new URL(url).pathname)
const loadError = (page: Page) =>
  page.console.some((entry) => /Failed to fetch dynamically imported module|net::ERR_CONNECTION_RESET/.test(entry.text))

/** Starts a document load without waiting for the client, which may never start. */
async function open(page: Page, path: string): Promise<void> {
  const count = page.documents.length
  const result = await page.session.send("Page.navigate", { url: new URL(path, page.origin).href })
  if (result.errorText) throw new Error(`Page.navigate ${path}: ${result.errorText}`)
  await page.waitFor(
    async () => page.documents.length,
    (length) => length > count,
    `the document request of ${path}`,
  )
}

browserDescribe("K49 · chunk load recovery", () => {
  eachPreview((library, target) => {
    let about = ""
    let appModules = ""
    beforeAll(async () => {
      const { root } = await preview(library)
      const manifest = (await Bun.file(join(root, ".output/server/manifest.json")).json()) as {
        app: { js: string[] }
        routes: Record<string, { js: string[] }>
      }
      about = new URL(manifest.routes.about!.js.at(-1)!, "http://x").pathname
      appModules = new URL(manifest.app.js.at(-1)!, "http://x").pathname
    })

    browserTest(
      "K49 (a) · a page chunk that fails once still navigates, with at most one document request",
      target,
      async (page) => {
        const failing = await page.failRequests(about, 1)
        await page.goto("/")
        const from = page.documents.length
        await page.click("About")
        await page.waitForPage("About", "/about")
        expect(failing.failed()).toBe(1)
        expect(documentPaths(page, from).length).toBeLessThanOrEqual(1)
        const errors = await chunkErrors(page)
        expect(
          errors.length === 0 ||
            (errors.length === 1 && errors[0]!.stage === "navigation" && errors[0]!.reload === true),
        ).toBe(true)
        expect(await page.text()).not.toContain(CHUNK_FAILED)
      },
    )

    browserTest(
      "K49 (b) · a page chunk that always fails reloads once, then keeps the server HTML",
      target,
      async (page) => {
        await page.failRequests(about)
        await page.goto("/")
        const from = page.documents.length
        await page.click("About")
        await page.waitFor(
          () => chunkErrors(page),
          (errors) => errors.length >= 2,
          "two app:chunkError entries",
        )
        expect(await chunkErrors(page)).toEqual([
          { stage: "navigation", reload: true },
          { stage: "startup", reload: false },
        ])
        expect(documentPaths(page, from)).toEqual(["/about"])
        expect(await page.heading()).toBe("About")
        await Bun.sleep(3_000)
        expect(documentPaths(page, from)).toEqual(["/about"])
        expect(loadError(page)).toBe(true)
      },
    )

    browserTest(
      "K49 (c) · with the reload stamp for the URL, a navigation shows the error page with 503 and loads no document",
      target,
      async (page) => {
        await page.failRequests(about)
        await page.goto("/")
        await page.evaluate(
          `sessionStorage.setItem("hamur:reload", JSON.stringify({ url: location.origin + "/about", at: Date.now() }))`,
        )
        const from = page.documents.length
        await page.click("About")
        await page.waitForText(CHUNK_FAILED)
        expect(await page.path()).toBe("/about")
        expect(documentPaths(page, from)).toEqual([])
        const entries = await k49(page)
        expect(entries.filter((entry) => entry.stage !== undefined)).toEqual([{ stage: "navigation", reload: false }])
        expect(entries.filter((entry) => entry.error !== undefined)).toEqual([{ error: 503 }])
      },
    )

    browserTest(
      "K49 (d) · an app-modules chunk that fails once still starts the client, with at most one document request after the load",
      target,
      async (page) => {
        const failing = await page.failRequests(appModules, 1)
        await page.goto("/")
        await page.waitForPage("Home", "/")
        expect(failing.failed()).toBe(1)
        expect(page.documents.length).toBeLessThanOrEqual(2)
        const documents = page.documents.length
        await page.click("About")
        await page.waitForPage("About", "/about")
        expect(page.documents.length).toBe(documents)
      },
    )

    browserTest(
      "K49 (e) · an app-modules chunk that always fails reloads once, then keeps the server HTML",
      target,
      async (page) => {
        await page.failRequests(appModules)
        await open(page, "/")
        await page.waitFor(
          async () => page.documents.length,
          (length) => length >= 2,
          "the reload",
        )
        await Bun.sleep(3_000)
        expect(documentPaths(page, 0)).toEqual(["/", "/"])
        expect(await page.heading()).toBe("Home")
        expect(loadError(page)).toBe(true)
      },
    )
  })
})
