import { afterAll, beforeAll, describe, expect } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type ConsoleEntry } from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

const LIBRARIES = ["angular", "html", "preact", "react", "solid", "svelte", "vue"]
const PATHS = ["/dash/broken", "/dash/render-broken"]
const MISMATCH = /mismatch|hydrat/i
const failedRequest = (entry: ConsoleEntry) =>
  entry.text.includes("Failed to load resource") || entry.text.startsWith("HamurError: load broke")

browserDescribe("route boundaries in the adapters", () => {
  for (const library of LIBRARIES) {
    describe(`boundaries-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c500`, origin: () => server!.origin, output: () => server?.output() ?? "" }
      const post = (path: string) => fetch(new URL(path, server!.origin), { method: "POST" })

      beforeAll(async () => {
        server = await previewFixture(`boundaries-${library}`, "c500")
        await post("/api/break")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      for (const path of PATHS) {
        browserTest(
          `${path} answers 500 with the dash nav and the boundary text, and hydrates without a warning`,
          target,
          async (page) => {
            const answer = await fetch(new URL(path, server!.origin), { headers: { accept: "text/html" } })
            const html = await answer.text()
            expect(answer.status).toBe(500)
            expect(html).toContain("Dash nav")
            expect(html).toContain("Dash boundary 500")
            expect(html).not.toContain("Render page ok")
            await page.goto(path)
            await page.waitForLines(["Dash nav", "Dash boundary 500", "Retry"])
            await Bun.sleep(300)
            expect((await page.text()).split("\n")).toEqual(["Dash nav", "Dash boundary 500", "Retry"])
            expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
            expect(page.problems(failedRequest)).toEqual([])
          },
        )

        browserTest(`a client navigation from / to ${path} shows the same view`, target, async (page) => {
          await page.goto("/")
          await page.click(path === "/dash/broken" ? "Dash broken" : "Dash render-broken")
          await page.waitForLines(["Dash nav", "Dash boundary 500", "Retry"])
          expect(await page.path()).toBe(path)
          expect(page.documents).toHaveLength(1)
          expect(page.problems(failedRequest)).toEqual([])
        })

        browserTest(
          `Retry on ${path} shows the page once the cause is fixed, and the boundary again while it is not`,
          target,
          async (page) => {
            await page.goto(path)
            await page.waitForText("Dash boundary 500")
            await page.click("Retry")
            await Bun.sleep(500)
            expect((await page.text()).split("\n")).toContain("Dash boundary 500")
            await post("/api/fix")
            try {
              await page.click("Retry")
              await page.waitForLines(
                ["Dash nav", path === "/dash/broken" ? "Broken page ok" : "Render page ok"],
                ["Dash boundary 500", "Retry"],
              )
              expect(page.documents).toHaveLength(1)
              expect(page.problems(failedRequest)).toEqual([])
            } finally {
              await post("/api/break")
            }
          },
        )
      }
    })
  }
})

const NOT_FOUND_PAGES = [
  { path: "/shop/7", lines: ["Shop nav", "Shop not found 404"] },
  { path: "/unknown", lines: ["Page not found 404"] },
  { path: "/docs/missing", lines: ["Docs nav", "Docs not found 404"] },
]
const notFoundLog = (entry: ConsoleEntry) => failedRequest(entry) || entry.text.startsWith("HamurError: Not Found")

browserDescribe("not-found components in the adapters", () => {
  for (const library of LIBRARIES) {
    describe(`boundaries-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c502`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewFixture(`boundaries-${library}`, "c502")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      for (const { path, lines } of NOT_FOUND_PAGES) {
        browserTest(
          `${path} answers 404 with ${lines.join(", ")}, and hydrates without a warning`,
          target,
          async (page) => {
            const answer = await fetch(new URL(path, server!.origin), { headers: { accept: "text/html" } })
            const html = await answer.text()
            expect(answer.status).toBe(404)
            for (const line of lines) expect(html).toContain(line)
            await page.goto(path)
            await page.waitForLines(lines)
            await Bun.sleep(300)
            expect((await page.text()).split("\n")).toEqual(lines)
            expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
            expect(page.problems(notFoundLog)).toEqual([])
          },
        )
      }

      browserTest(
        "a client navigation from / to /shop/7, whose load calls notFound(), shows the shop not-found component in the shop page",
        target,
        async (page) => {
          await page.goto("/")
          await page.click("Shop 7")
          await page.waitForLines(["Shop nav", "Shop not found 404"], ["Home"])
          expect(await page.path()).toBe("/shop/7")
          expect(page.documents).toHaveLength(1)
          expect(page.problems(notFoundLog)).toEqual([])
        },
      )
    })
  }
})

const SITE_TAGS = `({
  canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
  ogUrl: document.querySelector('meta[property="og:url"]')?.content ?? null,
  ogType: document.querySelector('meta[property="og:type"]')?.content ?? null,
})`

browserDescribe("the site head on a not-found page", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  const target = { label: "html-c503", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => {
    server = await previewFixture("boundaries-html", "c503", (root) =>
      writeFile(
        join(root, "hamur.config.ts"),
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { notFoundMode: "fuzzy" }, site: { url: "https://example.com" } }))\n`,
      ),
    )
  }, SERVER_TIMEOUT)
  afterAll(() => void server?.stop())

  browserTest(
    "a 404 over HTTP carries neither a canonical link nor og:url, and a page that exists does",
    target,
    async (page) => {
      const answer = await fetch(new URL("/unknown", server!.origin), { headers: { accept: "text/html" } })
      expect(answer.status).toBe(404)
      const html = await answer.text()
      expect(html).not.toContain("canonical")
      expect(html).not.toContain("og:url")
      await page.goto("/unknown")
      await page.waitForLines(["Page not found 404"])
      expect(await page.evaluate(SITE_TAGS)).toEqual({ canonical: null, ogUrl: null, ogType: "website" })
      await page.goto("/")
      expect(await page.evaluate(SITE_TAGS)).toEqual({
        canonical: "https://example.com/",
        ogUrl: "https://example.com/",
        ogType: "website",
      })
    },
  )

  browserTest("a not-found reached by a client navigation writes neither tag", target, async (page) => {
    await page.goto("/")
    await page.click("Shop 7")
    await page.waitForLines(["Shop nav", "Shop not found 404"], ["Home"])
    expect(page.documents).toHaveLength(1)
    expect(await page.evaluate(SITE_TAGS)).toEqual({ canonical: null, ogUrl: null, ogType: "website" })
  })
})

const ISLAND_PAGE = (marker: string, prefix: string) => `import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "${prefix}islands/Counter.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Standalone() {
  return (
    <main>
      <h1>${marker}</h1>
      <Island component={Counter} props={{ start: 1, label: "Island" }} on="load" />
    </main>
  )
}
`

const prepareStandalone = async (root: string) => {
  const write = (file: string, text: string) => writeFile(join(root, file), text)
  await write("app/error.tsx", ISLAND_PAGE("Error page island", "./"))
  await write("app/pages/_not-found.tsx", ISLAND_PAGE("Not-found island", "../"))
  await write("app/pages/boom.tsx", `export default function Boom() {\n  return <h1>Boom</h1>\n}\n`)
  await write(
    "app/pages/boom.load.ts",
    `import { createError } from "hamur/app"\n\nexport const load = () => {\n  throw createError({ status: 500, message: "boom" })\n}\n`,
  )
  await write(
    "app/pages/start.tsx",
    `import { Link } from "@hamur/adapter-react"\n\nexport default function Start() {\n  return (\n    <main>\n      <h1>Start</h1>\n      <Link to="/boom">Go boom</Link>\n      <Link to={"/no/such/page" as "/boom"}>Go lost</Link>\n    </main>\n  )\n}\n`,
  )
}

browserDescribe("an island error page and an island not-found page after a client navigation", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  const target = {
    label: "islands-react-standalone",
    origin: () => server!.origin,
    output: () => server?.output() ?? "",
  }

  beforeAll(async () => {
    server = await previewFixture("islands-react", "islands-react-standalone", prepareStandalone)
  }, SERVER_TIMEOUT)
  afterAll(() => void server?.stop())

  for (const [link, marker] of [
    ["Go boom", "Error page island"],
    ["Go lost", "Not-found island"],
  ] as const)
    browserTest(
      `a click on "${link}" from a hydrated page loads the document and its island hydrates`,
      target,
      async (page) => {
        await page.goto("/start")
        await page.waitForText("Start")
        const loaded = page.documents.length
        await page.click(link)
        await page.waitForText(marker)
        expect(page.documents).toHaveLength(loaded + 1)
        await page.waitFor(
          () =>
            page.evaluate<string | null>(
              `(() => { const button = document.getElementById("counter"); if (!button) return null; button.click(); return button.textContent; })()`,
            ),
          (text) => text !== null && !text.endsWith(" 1"),
          "the island to hydrate",
        )
        expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
      },
    )
})
