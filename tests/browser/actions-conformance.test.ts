import { expect } from "bun:test"
import { browserDescribe, browserTest, doorId, eachPreview, type Page } from "./runner.ts"

const requestsTo = (page: Page, prefix: string, from = 0) =>
  page.requests.slice(from).filter((url) => new URL(url).pathname.startsWith(prefix))
const calls = (page: Page, from: number) => requestsTo(page, "/_hamur/fn/", from).map((url) => new URL(url).pathname)
const ids = (...names: string[]) => names.map((name) => `/_hamur/fn/${doorId(name)}`)
const todos = async (page: Page) => Number((await page.text()).match(/^Todos: (\d+)$/m)![1])
const type = (page: Page, value: string) =>
  page.evaluate(`document.querySelector("input[name=title]:not([type=hidden])").value = ${JSON.stringify(value)}`)

browserDescribe("K55 handler forms", () => {
  eachPreview((library, target) => {
    browserTest(
      "K55 · a client Form post of createTodo shows Saving…, is one call with no document request, and the list is read again",
      target,
      async (page) => {
        await page.goto("/todos")
        const before = await todos(page)
        const from = page.requests.length
        const documents = page.documents.length
        await type(page, "k55-client")
        await page.click("Add")
        if (library !== "html") await page.waitForText("Saving…")
        await page.waitForLines(["k55-client", `Todos: ${before + 1}`], ["Saving…"])
        expect(calls(page, from)).toEqual(library === "html" ? [] : ids("createTodo", "loadTodos"))
        expect(page.documents).toHaveLength(library === "html" ? documents + 2 : documents)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K55 · an empty client post shows the failure's Error: Title is required and reads no loader",
      target,
      async (page) => {
        await page.goto("/todos")
        const from = page.requests.length
        const documents = page.documents.length
        await page.click("Add")
        await page.waitForLines(["Error: Title is required"], ["Saving…"])
        expect(calls(page, from)).toEqual(library === "html" ? [] : ids("createTodo"))
        expect(page.documents).toHaveLength(library === "html" ? documents + 1 : documents)
        expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
      },
    )

    browserTest(
      "K55 · a Form of removeTodo posts it, shows its value and the list loses the item",
      target,
      async (page) => {
        await page.goto("/todos")
        await type(page, "k55-remove")
        await page.click("Add")
        await page.waitForLines(["k55-remove"])
        const before = await todos(page)
        const from = page.requests.length
        const documents = page.documents.length
        await page.click("Remove k55-remove")
        await page.waitForLines(["Removed: k55-remove", `Todos: ${before - 1}`], ["k55-remove"])
        expect(calls(page, from)).toEqual(library === "html" ? [] : ids("removeTodo", "loadTodos"))
        expect(page.documents).toHaveLength(library === "html" ? documents + 1 : documents)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K55 · the same form posted natively answers the document and hydrates with the list",
      target,
      async (page) => {
        await page.goto("/todos")
        await type(page, "k55-native-browser")
        await page.evaluate(`document.querySelector("input[name=title]:not([type=hidden])").form.submit()`)
        await page.waitFor(
          async () => page.documents.length,
          (count) => count >= 2,
          "the document request of the native post",
        )
        await page.settle()
        await page.waitForPage("Todos", "/todos")
        await page.waitForLines(["k55-native-browser"])
        expect(page.problems()).toEqual([])
      },
    )
  })
})

browserDescribe("K57 server functions", () => {
  eachPreview((library, target) => {
    if (library !== "html") {
      browserTest(
        "K57 · a function returning a Date reaches useAction as a Date through the stub",
        target,
        async (page) => {
          await page.goto("/useaction")
          await page.waitForText("Time: none")
          await page.click("Get time")
          await page.waitForText("Time: Date 2026-01-01T00:00:00.017Z")
          expect(page.problems()).toEqual([])
        },
      )
    }

    browserTest(
      "K57 · the no-JS Form action={fn} posts to fn.url, lands back on the page and shows the result",
      target,
      async (page) => {
        await page.goto("/useaction")
        const before = await todos(page)
        await page.evaluate(`document.querySelector("form[data-hamur-form] input[name=title]").form.submit()`)
        await page.waitFor(
          async () => page.documents.length,
          (count) => count >= 2,
          "the document request of the post to fn.url",
        )
        await page.settle()
        await page.waitForPage("Use action", "/useaction")
        await page.waitForLines([`Todos: ${before + 1}`, `Last: ${before + 1}`])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
