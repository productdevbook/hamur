import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { useApp, useStrategy, withoutLocaleParam } from "../utils/i18n-reads.ts"
import { browserDescribe, browserTest, openTab, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

/** The inputs of the calls of app functions since `from` of `page.requests`; `null` for one without an input. */
const callsSince = (page: Page, from: number) =>
  page.requests
    .slice(from)
    .filter((url) => url.includes("/_hamur/fn/"))
    .map((url) => new URL(url).searchParams.get("input"))

const inLocale = (calls: Array<string | null>, code: string) => calls.filter((input) => input?.includes(`"${code}"`))

const link = (text: string) =>
  `[...document.querySelectorAll("a")].find((node) => node.textContent.trim() === ${JSON.stringify(text)})`

const clickLink = (page: Page, text: string) => page.evaluate(`${link(text)}.click()`)

/** Hovers the link and waits until what it asked for is there; gives the calls it sent. */
async function hover(page: Page, text: string): Promise<Array<string | null>> {
  const from = page.requests.length
  await page.evaluate(`${link(text)}.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))`)
  await page.waitFor(
    async () => callsSince(page, from).length,
    (sent) => sent > 0,
    `the hover of "${text}" to send its reads`,
  )
  await page.waitForQuiet()
  return callsSince(page, from)
}

/** Brings the tab to the front, as a hidden one paints nothing. */
const front = (page: Page) => page.session.send("Page.bringToFront")

/** A page with a link to a URL no page matches, with and without a locale. */
const addLostLinks = (root: string) =>
  Bun.write(
    join(root, "app/pages/links.ts"),
    `import { Link } from "@hamur/adapter-html"

export default () => \`<main><h1>Links</h1>\${Link({ to: "/fr/nope", locale: false, children: "Lost in French" })} \${Link({ to: "/nope", locale: false, children: "Lost" })}</main>\`
`,
  )

/** Clicks each link of `addLostLinks` on the page `from` and waits for the not-found page below the layout, whose title is `menus`'. */
async function clickLost(page: Page, from: string, menus: [french: string, plain: string]) {
  for (const [text, path, menu] of [
    ["Lost in French", "/fr/nope", menus[0]],
    ["Lost", "/nope", menus[1]],
  ] as const) {
    await page.goto(from)
    await page.waitForQuiet()
    await clickLink(page, text)
    await page.waitForPage("Nothing here", path)
    await page.waitForLines([`Layout: ${menu}`])
  }
}

const PREFIXED = [
  { strategy: "prefix_except_default", english: "" },
  { strategy: "prefix", english: "/en", app: "{ cookieStore: false }" },
  { strategy: "prefix_and_default", english: "", app: '{ routeDiscovery: "lazy" }' },
]

browserDescribe('param("locale") in the reads of a page and its layout', () => {
  for (const { strategy, english, app } of PREFIXED)
    describe(`${strategy}${app ? `, app: ${app}` : ""}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      beforeAll(async () => {
        server = await previewFixture("i18n-reads", `i18n-reads-${strategy}`, async (root) => {
          await useStrategy(root, strategy)
          if (app) await useApp(root, app)
          await addLostLinks(root)
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `i18n-reads-${strategy}`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "a switch of the language asks the reads of the page and of the layout again, and the read without it answers in the new one",
        target,
        async (page) => {
          await page.goto(`${english}/posts/one`)
          await page.waitForLines(["Layout: Menu", "Post one", "Notice: en"])
          await page.waitForQuiet()
          const from = page.requests.length
          await clickLink(page, "Français")
          await page.waitForPage("Article one", "/fr/posts/one")
          await page.waitForLines(["Layout: Carte", "Notice: fr"])
          const french = inLocale(callsSince(page, from), "fr")
          expect(french.some((input) => input!.includes('"one"'))).toBe(true)
          expect(french.some((input) => !input!.includes('"one"'))).toBe(true)
          expect(inLocale(callsSince(page, from), "en")).toEqual([])
          await clickLink(page, "English")
          await page.waitForPage("Post one", `${english}/posts/one`)
          await page.waitForLines(["Layout: Menu", "Notice: en"])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "a hover sends the reads, and one before the switch shows nothing of the old language",
        target,
        async (page) => {
          await page.goto(`${english}/posts/one`)
          await page.waitForQuiet()
          expect(inLocale(await hover(page, "Français"), "fr")).not.toEqual([])
          await clickLink(page, "Français")
          await page.waitForPage("Article one", "/fr/posts/one")
          await page.waitForLines(["Layout: Carte", "Notice: fr"])
          await page.waitForQuiet()

          const from = page.requests.length
          await hover(page, "Two")
          await clickLink(page, "Two")
          await page.waitForPage("Article two", "/fr/posts/two")
          await page.waitForLines(["Layout: Carte", "Notice: fr"])
          expect(inLocale(callsSince(page, from), "en")).toEqual([])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "after a switch useRoute().params and what a load file lists are the params of the path",
        target,
        async (page) => {
          await page.goto(`${english}/params/7`)
          await page.waitForLines(["Keys: id", "Load: id"])
          await page.waitForQuiet()
          await clickLink(page, "Français")
          await page.waitForPage("Params", "/fr/params/7")
          await page.waitForLines(["Keys: id", "Load: id", "Layout: Carte"])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("a click on a URL no page matches shows the not-found page below the layout", target, (page) =>
        clickLost(page, `${english}/links`, ["Carte", "Menu"]),
      )

      const twoTabs = async (page: Page) => {
        await page.goto(`${english}/posts/one`)
        await page.waitForQuiet()
        const other = await openTab(page)
        await front(other)
        await other.goto(`${english}/posts/one`)
        await clickLink(other, "Français")
        await other.waitForPage("Article one", "/fr/posts/one")
        await other.waitForQuiet()
        expect(await page.evaluate<string>("document.cookie")).toContain("hamur_locale=fr")

        await front(page)
        await page.waitForQuiet()
        const from = page.requests.length
        await hover(page, "Two")
        await clickLink(page, "Two")
        await page.waitForPage("Post two", `${english}/posts/two`)
        await page.waitForLines(["Layout: Menu"])
        expect(inLocale(callsSince(page, from), "fr")).toEqual([])

        await front(other)
        await hover(other, "Two")
        await clickLink(other, "Two")
        await other.waitForPage("Article two", "/fr/posts/two")
        await other.waitForLines(["Layout: Carte"])
        for (const tab of [page, other]) {
          expect(tab.documents).toHaveLength(1)
          expect(tab.problems()).toEqual([])
        }
      }

      browserTest("two tabs in two languages each keep their own, after a hover and a click", target, twoTabs)

      if (strategy === "prefix_except_default")
        browserTest("and where the browser has no cookieStore", target, async (page) => {
          await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
            source: 'Object.defineProperty(globalThis, "cookieStore", { value: undefined })',
          })
          await twoTabs(page)
        })
    })

  describe("no_prefix", () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture("i18n-reads", "i18n-reads-no-prefix", async (root) => {
        await useStrategy(root, "no_prefix")
        await withoutLocaleParam(root)
        await addLostLinks(root)
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "i18n-reads-no-prefix", origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest("a click on a URL no page matches shows the not-found page below the layout", target, (page) =>
      clickLost(page, "/links", ["Menu", "Menu"]),
    )

    browserTest(
      "setLocale asks the reads of the page and of the layout again, also those a hover sent before it",
      target,
      async (page) => {
        await page.goto("/posts/one")
        await page.waitForLines(["Layout: Menu", "Post one", "Notice: en"])
        await page.waitForQuiet()
        await hover(page, "Two")
        await page.evaluate('setLocale("fr")')
        await page.waitForLines(["Layout: Carte", "Article one", "Notice: fr"])
        await clickLink(page, "Two")
        await page.waitForPage("Article two", "/posts/two")
        await page.waitForLines(["Layout: Carte", "Notice: fr"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
