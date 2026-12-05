import { afterAll, beforeAll, describe, expect } from "bun:test"
import {
  browserDescribe,
  browserTest,
  devFixture,
  editFileAtomically,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const LIBRARIES = ["html", "preact", "react", "solid", "svelte", "vue"]
const MISMATCH = /mismatch|hydrat/i

const plain = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "")
const fromServer = (html: string, id: string) => new RegExp(`<p id="${id}"[^>]*>([^<]*)</p>`).exec(plain(html))?.[1]
const fromDom = (page: Page, id: string) =>
  page.evaluate<string>(`document.getElementById(${JSON.stringify(id)}).textContent`)
const post = (page: Page) => page.evaluate<string>(`document.getElementById("post").innerHTML`)
const served = async (origin: string) => (await fetch(`${origin}/post`, { headers: { accept: "text/html" } })).text()

browserDescribe(".md imports in both bundles", () => {
  for (const library of LIBRARIES) {
    describe(`markdown-imports-${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      beforeAll(async () => void (server = await previewFixture(`markdown-imports-${library}`, "c808")), SERVER_TIMEOUT)
      afterAll(() => void server?.stop())
      const target = { label: `${library}-c808`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      browserTest(
        "the server HTML and the hydrated page show the heading with its id and every heading",
        target,
        async (page) => {
          const html = await served(server!.origin)
          expect(plain(html)).toMatch(/<h1 id="hello-post"[^>]*>Hello post<\/h1>/)
          expect(plain(html)).toMatch(/<h2 id="second-part"[^>]*>Second part<\/h2>/)
          expect(plain(html)).toContain("<strong>bold</strong>")
          expect(fromServer(html, "title")).toBe("Imported post")
          expect(fromServer(html, "count")).toBe("2")
          expect(fromServer(html, "default-count")).toBe("2")
          await page.goto("/post")
          expect(await page.heading()).toContain("Imported")
          expect(await fromDom(page, "title")).toBe("Imported post")
          expect(await fromDom(page, "count")).toBe("2")
          expect(await fromDom(page, "default-count")).toBe("2")
          expect(await post(page)).toContain(`id="hello-post"`)
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("a client navigation renders the document from the client bundle", target, async (page) => {
        await page.goto("/")
        await page.click("Post")
        await page.waitForText("Imported post")
        expect(page.documents).toHaveLength(1)
        expect(await fromDom(page, "count")).toBe("2")
        expect(await post(page)).toContain("<strong>bold</strong>")
        expect(page.problems()).toEqual([])
      })
    })

    describe(`markdown-imports-${library} · dev`, () => {
      let server: Awaited<ReturnType<typeof devFixture>> | undefined
      beforeAll(async () => void (server = await devFixture(`markdown-imports-${library}`, "c808-dev")), SERVER_TIMEOUT)
      afterAll(() => void server?.stop())
      const target = {
        label: `${library}-c808-dev`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "an edit of post.md shows in the server HTML and in the open page without a restart",
        target,
        async (page) => {
          await page.goto("/post")
          await page.waitForText("Some bold text.")
          expect(await fromDom(page, "count")).toBe("2")

          await editFileAtomically(server!.root, "app/content/post.md", (source) =>
            source.replace("Some **bold** text.", "Some **edited** text.\n\n## Third part"),
          )
          await page.waitForText("Third part")
          expect(plain(await served(server!.origin))).toContain("<strong>edited</strong>")
          expect(fromServer(await served(server!.origin), "count")).toBe("3")
          await page.waitFor(
            () => fromDom(page, "count"),
            (count) => count === "3",
            "the count of the edited headings",
          )
          expect(page.problems()).toEqual([])
        },
        90_000,
      )
    })
  }
})
