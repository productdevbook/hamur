import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, type Page } from "./runner.ts"

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-data", origin: () => server!.origin, output: () => server?.output() ?? "" }

const thrown = (page: Page) =>
  page.problems((entry) => entry.text.includes("thrown") || entry.text.includes("status of 409"))

browserDescribe("qwik · data, state, head and boundaries", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-data", "qwik-data")
  }, 180_000)

  browserTest(
    "a useState write reaches every reader of the key and stays across a navigation",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Count: 1", "Shared count: 1"])
      await page.click("Bump")
      await page.waitForLines(["Count: 2", "Shared count: 2"])
      await page.click("Other")
      await page.waitForLines(["Other page", "Shared count: 2"], ["Data page"])
      await page.waitFor(page.title, (title) => title === "Other page", "the other page's title")
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("useFetch's refresh fetches again and useCookie's write sets the cookie", target, async (page) => {
    await page.gotoScriptFree("/")
    const first = Number(/Counted: (\d+)/.exec(await page.waitForLines(["Data page"]))?.[1])
    await page.click("Refresh")
    await page.waitForLines([`Counted: ${first + 1}`])
    await page.click("Dark")
    await page.waitForLines(["Theme: dark"])
    await page.waitFor(
      () => page.evaluate<string>("decodeURIComponent(document.cookie)"),
      (cookie) => cookie.includes('theme="dark"'),
      "the theme cookie",
    )
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("useHead follows the component's signals in the browser", target, async (page) => {
    await page.gotoScriptFree("/head")
    await page.waitForLines(["Head page"])
    expect(await page.title()).toBe("Head page · Qwik")
    await page.click("Count 0")
    await page.waitFor(
      () => page.evaluate<string | null>(`document.querySelector('meta[name="count"]')?.content ?? null`),
      (value) => value === "1",
      "the count meta",
    )
    expect(page.problems()).toEqual([])
  })

  browserTest("an ErrorBoundary shows its fallback for a throw after a click, and reset renders the children again", target, async (page) => {
    await page.gotoScriptFree("/element")
    await page.waitForLines(["Fallback: conflict in the render"])
    await page.click("Break")
    await page.waitForLines(["Fallback: thrown after a click"], ["Break"])
    const resets = await page.evaluate<number>(`document.querySelectorAll("#clicker #element-reset").length`)
    expect(resets).toBe(1)
    await page.evaluate(`document.querySelector("#clicker #element-reset").click()`)
    await page.waitForLines(["Break"], ["Fallback: thrown after a click"])
    expect(page.documents.length).toBe(1)
    expect(thrown(page)).toEqual([])
  })

  browserTest("a page that throws in a browser render shows its route boundary", target, async (page) => {
    await page.gotoScriptFree("/clicked")
    await page.waitForLines(["Clicked page"])
    await page.click("Break the page")
    await page.waitForLines(["Boundary 500 at /clicked", "useError: 500"], ["Clicked page"])
    expect(page.documents.length).toBe(1)
    expect(thrown(page)).toEqual([])
  })
})
