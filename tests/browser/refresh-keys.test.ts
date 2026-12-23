import { expect } from "bun:test"
import { browserDescribe, browserTest, doorId, eachPreview, type Page } from "./runner.ts"

const counter = async (page: Page, label: string) => {
  const text = await page.waitFor(
    () => page.text(),
    (value) => new RegExp(`^${label}: (\\d+|none)$`, "m").test(value),
    `a line "${label}: <n>"`,
  )
  const found = new RegExp(`^${label}: (\\d+|none)$`, "m").exec(text)![1]!
  return found === "none" ? Number.NaN : Number(found)
}

const loads = async (page: Page) => ({
  layout: await counter(page, "K59 layout runs"),
  at: await counter(page, "K59 layout at"),
  a: await counter(page, "K59 a runs"),
  b: await counter(page, "K59 b runs"),
})

const readCalls = (page: Page, since = 0) =>
  page.requests
    .slice(since)
    .map((url) => new URL(url).pathname)
    .filter((path) => path.startsWith("/_hamur/fn/"))
    .sort()
const ids = (...names: string[]) => names.map((name) => `/_hamur/fn/${doorId(name)}`).sort()

browserDescribe("K59 · the reads of a layout, a page and its child, and refresh", () => {
  eachPreview((_library, target) => {
    browserTest(
      "K59 · /k59/child, /k59 · a layout's useData(reads) value shows in the server HTML and after a client navigation",
      target,
      async (page) => {
        await page.goto("/k59/child")
        await page.waitForText("K59 user: ada")
        await page.goto("/about")
        await page.click("K59 page")
        await page.waitForPage("K59", "/k59")
        await page.waitForText("K59 user: ada")
        await page.click("K59 child")
        await page.waitForText("K59 child page")
        await page.waitForText("K59 user: ada")
        expect(page.documents).toHaveLength(2)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K59 · /k59 → /k59/child → /k59 · the layout's read and the parent's read are kept across a navigation from /k59 to /k59/child and back",
      target,
      async (page) => {
        await page.goto("/k59")
        const first = await loads(page)
        const requests = page.requests.length
        await page.click("K59 child")
        await page.waitForText("K59 child page")
        await page.waitFor(
          () => loads(page),
          (value) => !Number.isNaN(value.b),
          "the child's data",
        )
        const child = await loads(page)
        expect(child, "/k59 → /k59/child: client data").toMatchObject({
          layout: first.layout,
          at: first.at,
          a: first.a,
        })
        expect(
          readCalls(page, requests),
          "/k59 → /k59/child: only the child's handler is called, /k59 and the layout are kept",
        ).toEqual(ids("loadK59Child"))
        await page.click("K59 parent")
        await page.waitForNoText("K59 child page")
        expect(await loads(page), "/k59/child → /k59: client data").toMatchObject({
          layout: first.layout,
          at: first.at,
          a: first.a,
        })
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K59 · /k59/child · refresh(loadK59) runs the read of that handler again and no other",
      target,
      async (page) => {
        await page.goto("/k59/child")
        await page.waitForText("K59 child page")
        const before = await loads(page)
        const requests = page.requests.length
        await page.click("Refresh a")
        await page.waitFor(
          () => loads(page),
          (value) => value.a > before.a,
          "the parent's read to run again",
        )
        await Bun.sleep(300)
        const after = await loads(page)
        expect(after, "/k59/child after Refresh a: client data").toEqual({ ...before, a: before.a + 1 })
        expect(readCalls(page, requests), "/k59/child after Refresh a: only the handler of /k59 is called").toEqual(
          ids("loadK59"),
        )
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K59 · /k59/child · refresh() runs every read again and the layout's handler answers a new server timestamp",
      target,
      async (page) => {
        await page.goto("/k59/child")
        await page.waitForText("K59 child page")
        const before = await loads(page)
        const requests = page.requests.length
        await Bun.sleep(5)
        await page.click("Refresh all")
        await page.waitFor(
          () => loads(page),
          (value) => value.at > before.at,
          "the timestamp of the layout's handler to change",
        )
        const after = await loads(page)
        expect(after, "/k59/child after Refresh all: client data").toMatchObject({
          layout: before.layout + 1,
          a: before.a + 1,
          b: before.b + 1,
        })
        expect(readCalls(page, requests), "/k59/child after Refresh all: every handler is called once").toEqual(
          ids("loadK59Layout", "loadK59", "loadK59Child"),
        )
        expect(after.at).toBeGreaterThan(before.at)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
