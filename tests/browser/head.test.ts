import { afterAll, beforeAll, expect } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  eachPreview,
  LIBRARIES,
  libraryDescribe,
  type Page,
  pageFile,
  previewFixture,
  SERVER_TIMEOUT,
} from "./runner.ts"

const count = (page: Page, selector: string) =>
  page.evaluate<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`)
const headTags = (page: Page) => count(page, "meta[data-hamur-head]")

/** Waits for the head to hold exactly the tags a direct load of the page has, and none of `gone`. */
async function expectHead(page: Page, tags: number, gone: string[]): Promise<void> {
  await page.waitFor(
    async () => [await headTags(page), ...(await Promise.all(gone.map((name) => count(page, `meta[name=${name}]`))))],
    ([total, ...leaked]) => total === tags && leaked.every((n) => n === 0),
    `${tags} head meta tags and none of ${gone.join(", ")}`,
  )
}

browserDescribe("head", () => {
  eachPreview((library, target) => {
    if (pageFile(library, "head-leak")) {
      browserTest(
        "K32 · a page's useHead entries leave with the page, also when its useFetch suspended",
        target,
        async (page) => {
          await page.goto("/about")
          const base = await headTags(page)
          await page.goto("/head-leak")
          await page.waitForPage("Head leak", "/head-leak")
          await page.waitForText("Hello: world")
          expect(await count(page, "meta[name=k32]")).toBe(1)
          for (let round = 0; round < 4; round++) {
            await page.click("About")
            await page.waitForPage("About", "/about")
            await expectHead(page, base, ["k32"])
            await page.click("Head leak")
            await page.waitForPage("Head leak", "/head-leak")
            await page.waitForText("Hello: world")
            expect(await count(page, "meta[name=k32]")).toBe(1)
          }
          await page.click("About")
          await page.waitForPage("About", "/about")
          await expectHead(page, base, ["k32"])
          expect(page.documents).toHaveLength(2)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "K32 · the useHead of a child that throws inside an ErrorBoundary is gone after the page is left",
        target,
        async (page) => {
          await page.goto("/about")
          const base = await headTags(page)
          await page.goto("/head-boundary")
          await page.waitForText("Caught: Internal Server Error")
          await page.click("About")
          await page.waitForPage("About", "/about")
          await expectHead(page, base, ["k32-leak"])

          await page.click("Head boundary")
          await page.waitForText("Caught: kaboom")
          await page.click("About")
          await page.waitForPage("About", "/about")
          await expectHead(page, base, ["k32-leak"])
          expect(page.documents).toHaveLength(2)
        },
      )
    }

    if (pageFile(library, "head")) {
      browserTest("K33 · the html attributes of a server-rendered page go when it is left", target, async (page) => {
        const home = await (await fetch(new URL("/", page.origin))).text()
        const expected = /<html[^>]*\blang="([^"]*)"/.exec(home)?.[1] ?? null
        await page.goto("/head")
        await page.waitForText("Head")
        expect(await page.evaluate("document.documentElement.getAttribute('lang')")).toBe("tr")
        // html's hydrate and qwik's resumed start push the page's entries but apply nothing, so the head manager's first apply() is the navigation's.
        if (library !== "html" && library !== "qwik")
          expect(await page.evaluate("document.documentElement.hasAttribute('data-hamur-head-attrs')")).toBe(false)
        await page.click("Root home")
        await page.waitForPage("Home", "/")
        await page.waitFor(
          () => page.evaluate("document.documentElement.getAttribute('lang')"),
          (lang) => lang === expected,
          `lang ${expected}`,
        )
        expect(await page.evaluate("document.documentElement.hasAttribute('data-hamur-head-attrs')")).toBe(false)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })
    }

    if (pageFile(library, "styled")) {
      browserTest(
        "a layout's keyed and unkeyed useHead styles are the server's elements after hydration and after a client navigation, with the head applied in between",
        target,
        async (page) => {
          const styled = `Array.from(document.querySelectorAll("style[data-hamur-head]")).filter((el) => el.textContent.startsWith(".styled-"))`
          const styles = () => page.evaluate<string[]>(`${styled}.map((el) => el.textContent).sort()`)
          const fromServer = () => page.evaluate<boolean[]>(`${styled}.map((el) => el.__server === true)`)
          const color = () =>
            page.evaluate<string>(`getComputedStyle(document.querySelector("header.styled-plain")).color`)
          const expected = [".styled-keyed{color:rgb(1, 2, 3)}", ".styled-plain{color:rgb(4, 5, 6)}"]
          await page.goto("/styled")
          await page.waitForPage("Styled one", "/styled")
          await page.settle()
          expect(await styles()).toEqual(expected)
          expect(await color()).toBe("rgb(4, 5, 6)")
          expect(await fromServer()).toEqual([true, true])

          await page.click("Styled two")
          await page.waitForPage("Styled two", "/styled-two")
          await page.waitForServerTitle("/styled-two")
          await page.settle()
          expect(await styles()).toEqual(expected)
          expect(await color()).toBe("rgb(4, 5, 6)")
          expect(await fromServer()).toEqual([true, true])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    }
  })
})

browserDescribe("head of a load file", () => {
  for (const library of LIBRARIES) {
    libraryDescribe(library, `head-loader-${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      beforeAll(
        async () => void (server = await previewFixture(`head-loader-${library}`, `head-loader-${library}`)),
        SERVER_TIMEOUT,
      )
      afterAll(() => server?.stop())
      const target = {
        label: `head-loader-${library}-preview`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "the head of a load file is the SSR title, then each navigation's, then the reloaded one",
        target,
        async (page) => {
          const html = await (await fetch(new URL("/blog/a", page.origin))).text()
          expect(html.match(/<title>([^<]*)<\/title>/)?.[1]).toBe("Post a")

          await page.goto("/blog/a")
          await page.waitForPage("Post a", "/blog/a")
          expect(await page.title()).toBe("Post a")

          await page.settle()
          const requests = page.requests.length
          await page.click("Post b")
          await page.waitForPage("Post b", "/blog/b")
          await page.waitFor(
            () => page.title(),
            (title) => title === "Post b",
            "the title Post b",
          )
          expect(page.requests.slice(requests).filter((url) => url.includes("/_hamur/data"))).toEqual([])
          expect(page.documents).toHaveLength(1)

          await page.goto("/blog/b")
          await page.waitForPage("Post b", "/blog/b")
          expect(await page.title()).toBe("Post b")
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "a useServerSeoMeta tag is in the SSR, stays after hydration and a navigation, and is not in the client assets",
        target,
        async (page) => {
          const html = await (await fetch(new URL("/blog/a", page.origin))).text()
          expect(html).toContain('<meta property="og:title" content="srv-og-Post a" data-hamur-head="s">')
          const serverTags = () =>
            page.evaluate<string[]>(
              `Array.from(document.querySelectorAll('meta[property="og:title"]'), (el) => el.getAttribute("content") + " " + el.getAttribute("data-hamur-head"))`,
            )

          await page.goto("/blog/a")
          await page.waitForPage("Post a", "/blog/a")
          await page.settle()
          expect(await serverTags()).toEqual(["srv-og-Post a s"])

          await page.click("Post b")
          await page.waitForPage("Post b", "/blog/b")
          await page.waitFor(
            () => page.title(),
            (title) => title === "Post b",
            "the title Post b",
          )
          expect(await serverTags()).toEqual(["srv-og-Post a s"])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])

          const publicDir = join(server!.root, ".output/public")
          const files = (await readdir(publicDir, { recursive: true, withFileTypes: true })).filter(
            (entry) => entry.isFile() && /\.m?js$/.test(entry.name),
          )
          expect(files.length).toBeGreaterThan(0)
          for (const file of files)
            expect(await Bun.file(join(file.parentPath, file.name)).text(), file.name).not.toContain("srv-og-")
        },
      )
    })
  }
})
