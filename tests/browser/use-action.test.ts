import { expect } from "bun:test"
import { browserDescribe, browserTest, doorId, eachPreview, type Page } from "./runner.ts"

const todos = async (page: Page) => Number((await page.text()).match(/^Todos: (\d+)$/m)![1])
const saved = async (page: Page) => Number((await page.text()).match(/^Saved: (\d+)$/m)![1])
const functions = (page: Page, from = 0) =>
  page.requests
    .slice(from)
    .filter(
      (url) =>
        new URL(url).pathname.startsWith("/_hamur/fn/") &&
        new URL(url).pathname !== `/_hamur/fn/${doorId("loadUseaction")}`,
    )
const listed = (page: Page) =>
  page.evaluate<string[]>(`[...document.querySelectorAll("li")].map((item) => item.textContent.trim())`)

browserDescribe("useAction and useFormStatus", () => {
  eachPreview((library, target) => {
    if (library !== "html") {
      browserTest(
        "K57 · a button bound to useAction shows pending while the function waits, then the new list, with one function call and one read of the page loader",
        target,
        async (page) => {
          await page.goto("/useaction")
          await page.waitForText("Pending: false")
          const before = await todos(page)
          const from = page.requests.length
          await page.click("Add todo")
          await page.waitForText("Pending: true")
          await page.waitForLines([`Todos: ${before + 1}`, "Pending: false", `Last: ${before + 1}`])
          expect((await listed(page)).at(-1)).toBe("one")
          expect(functions(page, from)).toHaveLength(1)
          expect(
            page.requests
              .slice(from)
              .filter((url) => new URL(url).pathname === `/_hamur/fn/${doorId("loadUseaction")}`),
          ).toHaveLength(1)
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("two rapid run calls reach the server one after another, in order", target, async (page) => {
        await page.goto("/useaction")
        await page.waitForText("Pending: false")
        const before = await todos(page)
        const from = page.requests.length
        const started = Date.now()
        await page.click("Add two")
        await page.waitFor(
          async () => functions(page, from).length,
          (count) => count >= 1,
          "the first function request",
        )
        await Bun.sleep(100)
        expect(functions(page, from)).toHaveLength(1)
        await page.waitForLines([`Todos: ${before + 2}`, "Pending: false"])
        // real clock: two calls one after the other take at least the sum of their 300 ms; a lower bound cannot fail on a slow runner
        expect(Date.now() - started).toBeGreaterThanOrEqual(600)
        expect((await listed(page)).slice(-2)).toEqual(["first", "second"])
        expect(functions(page, from)).toHaveLength(2)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })

      browserTest(
        "K57 · a submit button disabled by useFormStatus().pending is disabled during the post and enabled after, with the form's action",
        target,
        async (page) => {
          await page.goto("/status")
          await page.waitForLines(["Form pending: false", "Form action: none"])
          const before = await saved(page)
          const disabled = () => page.evaluate<boolean>(`document.querySelector("form button").disabled`)
          expect(await disabled()).toBe(false)
          await page.click("Save")
          await page.waitForLines(["Form pending: true", `Form action: /_hamur/fn/${doorId("actionStatus")}`])
          expect(await disabled()).toBe(true)
          await page.waitForLines([`Saved: ${before + 1}`, "Form pending: false"])
          expect(await disabled()).toBe(false)
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "a form running a handler through the stub has data-pending from submit until the run ends",
        target,
        async (page) => {
          await page.goto("/status")
          const before = await saved(page)
          const pending = () =>
            page.evaluate<boolean>(`document.querySelector("form[data-hamur-form]").hasAttribute("data-pending")`)
          expect(await pending()).toBe(false)
          await page.click("Save")
          await page.waitFor(pending, Boolean, "data-pending on the form")
          await page.waitForText(`Saved: ${before + 1}`)
          await page.waitFor(pending, (value) => value === false, "data-pending gone")
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    }

    browserTest("the server renders useAction's initial state and the page hydrates with it", target, async (page) => {
      await page.goto("/useaction")
      await page.waitForLines(["Pending: false", "Last: none"])
      expect(page.problems()).toEqual([])
    })
  })
})
