import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("handler forms on a page", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("actions", "actions")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "actions", origin: () => server!.origin, output: () => server?.output() ?? "" }
  const calls = (urls: string[]) =>
    urls.map((url) => new URL(url).pathname).filter((path) => path.startsWith("/_hamur/fn/"))
  const fill = (index: number, value: string) =>
    `document.querySelectorAll("input[name=title]")[${index}].value = ${JSON.stringify(value)}`

  browserTest(
    "a form post of addTodo is a document post that follows the redirect, with no handler call",
    target,
    async (page) => {
      await page.goto("/todos")
      await page.waitForText("Add")
      const before = page.requests.length
      await page.evaluate(fill(0, "from-navigator"))
      await page.click("Add")
      await page.waitForText("from-navigator")
      expect(calls(page.requests.slice(before))).toEqual([])
      expect(page.documents).toHaveLength(3)
      expect(await page.path()).toBe("/todos")
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a post of removeTodo answers the page without the item, with no handler call", target, async (page) => {
    await page.goto("/todos")
    await page.evaluate(fill(0, "gone-item"))
    await page.click("Add")
    await page.waitForText("gone-item")
    const before = page.requests.length
    await page.evaluate(fill(1, "gone-item"))
    await page.click("Remove")
    await page.waitForNoText("gone-item")
    expect(calls(page.requests.slice(before))).toEqual([])
    expect(page.documents).toHaveLength(4)
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "a post of a handler that calls refresh(event, fn) answers the page with fresh loader data in one document request",
    target,
    async (page) => {
      await page.goto("/todos")
      const before = page.requests.length
      await page.evaluate(fill(2, "one-trip"))
      await page.click("Refresh")
      await page.waitForText("one-trip")
      await page.settle()
      expect(calls(page.requests.slice(before))).toEqual([])
      expect(page.documents).toHaveLength(2)
      expect(page.problems()).toEqual([])
    },
  )
})
