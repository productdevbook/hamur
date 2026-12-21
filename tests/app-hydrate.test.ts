import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { BuildReport } from "../packages/hamur/src/build/route-report.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"

describe('app.hydrate "islands"', () => {
  let app: Fixture
  let entry: string

  beforeAll(async () => {
    app = await buildFixture("app-hydrate")
    entry = ((await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as { entry: string }).entry
  }, 120_000)
  afterAll(() => app?.close())

  const ask = async (path: string) => {
    const response = await app.fetch(path, { headers: { accept: "text/html" } })
    return { status: response.status, html: await response.text() }
  }

  test("a page with an island ships the islands runtime and never the app entry", async () => {
    const { html } = await ask("/")
    expect(html).toContain("APP_HYDRATE_HOME")
    expect(html).toContain("<hamur-island")
    expect(html).toContain('"islands":true')
    expect(html).toMatch(/<script type="module" src="[^"]+"/)
    expect(html).not.toContain(`src="${entry}"`)
    expect(html).not.toContain(`href="${entry}"`)
  })

  test("a page without an island, a layer's page, the 404 and the built-in error page ship no script", async () => {
    for (const [path, status, text] of [
      ["/text", 200, "APP_HYDRATE_TEXT"],
      ["/about", 200, "APP_HYDRATE_ABOUT"],
      ["/docs", 200, "APP_HYDRATE_INDEX"],
      ["/no/such/page", 404, "<h1>Lost</h1>"],
      ["/broken", 500, "500"],
    ] as const) {
      const answer = await ask(path)
      expect([path, answer.status]).toEqual([path, status])
      expect(answer.html, path).toContain(text)
      expect(answer.html, path).not.toContain('<script type="module"')
      expect(answer.html, path).not.toContain("__hamur_payload")
    }
  })

  test('a page that sets meta.hydrate: "full" loads the app entry, below an island page too', async () => {
    for (const path of ["/editor", "/docs/live"]) {
      const { html } = await ask(path)
      expect(html, path).toContain(`src="${entry}"`)
      expect(html, path).not.toContain('"islands":true')
    }
  })

  test("the client build holds the pages a hydrated page renders, and no other", async () => {
    const dir = join(app.root, ".output/public/_hamur")
    const code = (
      await Promise.all(
        (await readdir(dir, { recursive: true }))
          .filter((file) => file.endsWith(".js"))
          .map((file) => Bun.file(join(dir, file)).text()),
      )
    ).join("\n")
    const found = [...new Set(code.match(/APP_HYDRATE_[A-Z]+/g))].sort()
    expect(found).toEqual(["APP_HYDRATE_DOCS", "APP_HYDRATE_EDITOR", "APP_HYDRATE_LIVE"])
  })

  test("the route report says islands, with the runtime as the first load", async () => {
    const { routes } = (await Bun.file(join(app.root, ".output/report.json")).json()) as BuildReport
    const row = (path: string) => routes.find((route) => route.path === path)!
    expect(row("/text")).toMatchObject({ hydrate: "islands" })
    expect(row("/text").firstLoad.files.length).toBeGreaterThan(0)
    expect(row("/text")).not.toHaveProperty("navigation")
    expect(row("/text").firstLoad.gzip).toBeLessThan(row("/editor").firstLoad.gzip)
    expect(row("/editor")).toMatchObject({ hydrate: "full" })
  })
})
