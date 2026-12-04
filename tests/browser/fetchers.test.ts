import { expect } from "bun:test"
import { browserDescribe, browserTest, doorId, eachPreview, type Page } from "./runner.ts"

const likes = async (page: Page) => Number((await page.text()).match(/^Likes: (\d+)$/m)![1])
const functions = (page: Page, from = 0) =>
  page.requests
    .slice(from)
    .map((url) => new URL(url).pathname)
    .filter((path) => path.startsWith("/_hamur/fn/"))

browserDescribe("Instances of one handler", () => {
  eachPreview((library, target) => {
    browserTest(
      "K56 · a like posts through an instance of likeFetcher and the count goes up without changing location.href or history.length",
      target,
      async (page) => {
        await page.goto("/fetcher")
        const before = await likes(page)
        const href = await page.evaluate<string>("location.href")
        const length = await page.evaluate<number>("history.length")
        const from = page.requests.length
        await page.click("Like")
        await page.waitForText(`Likes: ${before + 1}`)
        if (library === "html") {
          expect(functions(page, from)).toEqual([])
          expect(page.documents).toHaveLength(2)
          expect(page.problems()).toEqual([])
          return
        }
        await page.waitForText("Like state: idle")
        expect(await page.evaluate<string>("location.href")).toBe(href)
        expect(await page.evaluate<number>("history.length")).toBe(length)
        expect(functions(page, from)).toEqual([
          `/_hamur/fn/${doorId("likeFetcher")}`,
          `/_hamur/fn/${doorId("loadFetcher")}`,
        ])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K56 · while two instances post two runs are pending, then none once the page data is fresh",
      target,
      async (page) => {
        await page.goto("/fetcher")
        const before = await likes(page)
        if (library === "html") {
          await page.click("Slow first")
          await page.waitForText(`Likes: ${before + 1}`)
          expect(functions(page)).toEqual([])
          expect(page.documents).toHaveLength(2)
          expect(page.problems()).toEqual([])
          return
        }
        await page.click("Slow first")
        await page.click("Slow second")
        await page.waitForText("Fetchers: 2")
        await page.waitForLines([`Likes: ${before + 2}`, "Fetchers: 0"])
        expect(functions(page).filter((path) => path === `/_hamur/fn/${doorId("likeFetcher")}`)).toHaveLength(2)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    if (library !== "html") {
      browserTest("two instances of one handler keep their own results", target, async (page) => {
        await page.goto("/keyless")
        await page.click("Keyless second")
        await page.waitForLines(["Second result: second", "First result: none"])
        await page.click("Keyless first")
        await page.waitForLines(["First result: first", "Second result: second"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })

      browserTest(
        "K56 · useAction(fn).run() posts a JSON body the handler reads as its input, with no document request",
        target,
        async (page) => {
          await page.goto("/submit")
          await page.waitForText("Saved: none")
          await page.click("Submit JSON")
          await page.waitForText("Saved: json")
          expect(functions(page)).toEqual([`/_hamur/fn/${doorId("saveSubmit")}`])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    }
  })
})
