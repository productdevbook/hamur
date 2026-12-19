import { expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, eachPreview, preview, type Page } from "./runner.ts"

const PATH = "/run-time-components"
const HEADING = "Run-time components"
const COUNT = (count: number) => `Count Tally ${count} here.`

/** The tally's padding comes from its own stylesheet and its border from the page's, which comes after it. */
const tallyStyle = (page: Page) =>
  page.evaluate<string[]>(
    `(() => { const { paddingLeft, borderTopWidth } = getComputedStyle(document.querySelector("button.tally")); return [paddingLeft, borderTopWidth] })()`,
  )

const chunkErrors = (page: Page) =>
  page.evaluate<Array<{ stage?: string }>>(
    `JSON.parse(sessionStorage.getItem("k49") ?? "[]").filter((entry) => entry.stage !== undefined)`,
  )

/** The client chunks with the code of the `Badge` component, by its attribute. */
async function badgeChunks(library: string): Promise<string[]> {
  const base = join((await preview(library)).root, ".output/public")
  const found: string[] = []
  for await (const file of new Bun.Glob("**/*.js").scan({ cwd: base }))
    if ((await Bun.file(join(base, file)).text()).includes("data-color")) found.push(`/${file}`)
  if (!found.length) throw new Error("no client chunk holds the Badge component")
  return found
}

browserDescribe("components of a document rendered at run time", () => {
  eachPreview((library, target) => {
    browserTest(
      "the document hydrates with no mismatch, with the styles of its component below the page's and its handler at work",
      target,
      async (page) => {
        await page.goto(PATH)
        await page.waitForPage(HEADING, PATH)
        await page.waitForText(COUNT(0))
        await page.waitForText("Heads up")
        await page.waitForText("Unknown kept text.")
        await page.waitForText("Own Mine badge.")
        expect(await tallyStyle(page)).toEqual(["11px", "2px"])
        if (library !== "html") {
          await page.click("Tally 0")
          await page.waitForText(COUNT(1))
        }
        expect(page.documents).toHaveLength(1)
        expect(page.console.filter((entry) => /mismatch|hydrat|no component/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a client navigation shows the page with its components and their styles", target, async (page) => {
      await page.goto("/content-renderer")
      await page.waitForPage("Content renderer", "/content-renderer")
      await page.click(HEADING)
      await page.waitForPage(HEADING, PATH)
      await page.waitForText(COUNT(0))
      expect(await tallyStyle(page)).toEqual(["11px", "2px"])
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "a new document that names a component not loaded yet takes the old one's place once it is whole",
      target,
      async (page) => {
        await page.goto(PATH)
        await page.waitForText(COUNT(0))
        await page.evaluate(
          `(() => {
            window.__gaps = 0;
            new MutationObserver(() => { if (!document.querySelector(".alert, .badge")) window.__gaps++ }).observe(document.getElementById(${JSON.stringify(page.rootId)}), { childList: true, subtree: true });
          })()`,
        )
        await page.click("Next document")
        await page.waitForText("Next New document.")
        await page.waitFor(
          () =>
            page.evaluate<string | null | undefined>(`document.querySelector(".badge")?.getAttribute("data-color")`),
          (color) => color === "green",
          "the Badge component",
        )
        expect(await page.evaluate<number>("window.__gaps")).toBe(0)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a component chunk that fails after the start leaves the component's text and is one lazy chunk error",
      target,
      async (page) => {
        for (const chunk of await badgeChunks(library)) await page.failRequests(chunk)
        await page.goto(PATH)
        await page.waitForText(COUNT(0))
        await page.click("Next document")
        await page.waitForText("Next New document.")
        expect(await page.evaluate<boolean>(`document.querySelector(".badge") !== null`)).toBe(false)
        expect(await chunkErrors(page)).toEqual([{ stage: "lazy", reload: false }] as never)
        expect(page.documents).toHaveLength(1)
      },
    )
  })
})
