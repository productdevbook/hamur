import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, doorId, eachPreview, preview, SERVER_TIMEOUT, type Page } from "./runner.ts"

const loads = async (page: Page) => Number((await page.text()).match(/^Loads: (\d+)$/m)![1])
const functions = (page: Page, from = 0) =>
  page.requests
    .slice(from)
    .map((url) => new URL(url).pathname)
    .filter((path) => path.startsWith("/_hamur/fn/"))

browserDescribe("Form", () => {
  eachPreview((library, target) => {
    if (library === "vue")
      browserTest("a mounted form switches from a handler to a GET action", target, async (page) => {
        await page.goto("/submit")
        await page.click("Use URL")
        await page.click("Follow action")
        await page.waitForPage("About", "/about")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })
    browserTest(
      "a Form post is one call of saveForm and one read of loadForm, with no document request",
      target,
      async (page) => {
        await page.goto("/form")
        const before = await loads(page)
        const from = page.requests.length
        await page.evaluate(`document.querySelector("input[name=title]").value = "x"`)
        await page.click("Save")
        await page.waitForText(`Loads: ${before + 1}`)
        if (library === "html") {
          expect(functions(page, from)).toEqual([])
          expect(page.documents).toHaveLength(2)
        } else {
          expect(functions(page, from)).toEqual([
            `/_hamur/fn/${doorId("saveForm")}`,
            `/_hamur/fn/${doorId("loadForm")}`,
          ])
          expect(page.documents).toHaveLength(1)
        }
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "the form posts natively when the navigator does not take it: one document request, the page answers and hydrates",
      target,
      async (page) => {
        await page.goto("/form")
        const from = page.requests.length
        await page.evaluate(`document.querySelector("form[data-hamur-form]").submit()`)
        await page.waitFor(
          async () => page.documents.length,
          (count) => count === 2,
          "the document request of the native post",
        )
        await page.settle()
        await page.waitForPage("Form", "/form")
        expect(functions(page, from)).toEqual([])
        expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
      },
    )

    browserTest(
      "a native post renders the failure's errors.title and the saved title from payload.handlerState, and the page hydrates with them",
      target,
      async (page) => {
        await page.goto("/form")
        await page.evaluate(`document.querySelector("form[data-hamur-form]").submit()`)
        await page.waitFor(
          async () => page.documents.length,
          (count) => count === 2,
          "the document request of the native post",
        )
        await page.settle()
        await page.waitForLines(["Form", "Error: Title is required", "Revalidation: idle"], ["Saving…"])
        expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
        await page.evaluate(`document.querySelector("input[name=title]").value = "native"`)
        await page.evaluate(`document.querySelector("form[data-hamur-form]").submit()`)
        await page.waitFor(
          async () => page.documents.length,
          (count) => count === 3,
          "the second native post",
        )
        await page.settle()
        await page.waitForLines(["Saved: native"], ["Error: Title is required"])
        expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
      },
    )

    browserTest(
      "a client submission goes submitting, then the handler's errors.title, then the saved title with fresh data, and a later navigation drops the result",
      target,
      async (page) => {
        await page.goto("/form")
        const before = await loads(page)
        if (library === "html") {
          await page.click("Save")
          await page.waitFor(
            async () => page.documents.length,
            (count) => count === 2,
            "the document request of the post",
          )
          await page.waitForLines(["Error: Title is required"])
          await page.evaluate(`document.querySelector("input[name=title]").value = "client"`)
          await page.click("Save")
          await page.waitFor(
            async () => page.documents.length,
            (count) => count === 3,
            "the document request of the second post",
          )
          await page.waitForLines(["Saved: client"], ["Error: Title is required"])
          expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
          return
        }
        await page.click("Save")
        await page.waitForText("Saving…")
        await page.waitForText("Action pending")
        await page.waitForLines(["Error: Title is required", `Loads: ${before}`], ["Saving…", "Action pending"])
        await page.evaluate(`document.querySelector("input[name=title]").value = "client"`)
        await page.click("Save")
        await page.waitForText("Saving…")
        await page.waitForLines(
          ["Saved: client", `Loads: ${before + 1}`, "Revalidation: idle"],
          ["Saving…", "Error: Title is required"],
        )
        expect(page.documents).toHaveLength(1)
        for (const path of ["/about", "/form"]) {
          await page.evaluate(
            `(() => { const link = document.createElement("a"); link.href = ${JSON.stringify(path)}; document.body.append(link); link.click(); link.remove(); })()`,
          )
          await page.waitForPage(path === "/form" ? "Form" : "About", path)
        }
        await page.waitForText("Revalidation: idle")
        expect(
          (await page.text()).split("\n").filter((line) => line.startsWith("Saved:") || line.startsWith("Error:")),
        ).toEqual([])
        expect(page.documents).toHaveLength(1)
        expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
      },
    )

    if (library !== "html") {
      browserTest("router.refresh() runs the page's read once, in place", target, async (page) => {
        await page.goto("/form")
        const before = await loads(page)
        const from = page.requests.length
        await page.click("Reload")
        await page.waitForText(`Loads: ${before + 1}`)
        expect(functions(page, from)).toEqual([`/_hamur/fn/${doorId("loadForm")}`])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })
    }
  })
})

browserDescribe("conformance-angular · preview", () => {
  let server: Awaited<ReturnType<typeof preview>> | undefined
  const target = { label: "angular-preview", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => void (server = await preview("angular")), SERVER_TIMEOUT)

  browserTest(
    "K55 · with JavaScript off the form of createTodo posts natively to /todos?_fn=<id>, and the answer's redirect lists the todo",
    target,
    async (page) => {
      await page.session.send("Emulation.setScriptExecutionDisabled", { value: true })
      try {
        await page.gotoScriptFree("/todos")
        const action = await page.evaluate<string>(
          `[...document.querySelectorAll("form[data-hamur-form]")].at(-1).getAttribute("action")`,
        )
        expect(action).toBe(`/todos?_fn=${doorId("createTodo")}`)
        await page.evaluate(`document.querySelector("input[name=title]:not([type=hidden])").value = "angular-nojs"`)
        const from = page.documents.length
        await page.click("Add")
        await page.waitFor(
          async () => page.documents.length,
          (length) => length > from,
          "the document request of the post",
        )
        await page.waitForLines(["angular-nojs"])
        expect(await page.path()).toBe("/todos")
      } finally {
        await page.session.send("Emulation.setScriptExecutionDisabled", { value: false })
      }
    },
  )

  browserTest("K76 · with JavaScript off a fail() answers a document that shows its data", target, async (page) => {
    await page.session.send("Emulation.setScriptExecutionDisabled", { value: true })
    try {
      await page.gotoScriptFree("/k76")
      const from = page.documents.length
      await page.click("Save")
      await page.waitFor(
        async () => page.documents.length,
        (length) => length > from,
        "the document request of the post",
      )
      await page.waitForLines(["Failure: 422 Name is required", "Result: none"])
    } finally {
      await page.session.send("Emulation.setScriptExecutionDisabled", { value: false })
    }
  })

  browserTest(
    "K76 · with JavaScript the form calls k76Save through its stub with no document request, and a named post shows the value",
    target,
    async (page) => {
      await page.goto("/k76")
      await page.waitForText("Failure: none")
      await page.click("Save")
      await page.waitForLines(["Failure: 422 Name is required", "Result: none"])
      expect(page.documents).toHaveLength(1)
      await page.evaluate(`document.querySelector("form[data-hamur-form] input[name=name]").value = "k76-js"`)
      await page.click("Save")
      await page.waitForLines(["Failure: none", "Result: Saved k76-js"])
      expect(page.documents).toHaveLength(1)
      expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
    },
  )

  browserTest(
    "K57 · inside the Form injectFormStatus is pending while the post runs, and injectAction shows its value after",
    target,
    async (page) => {
      await page.goto("/useaction")
      await page.waitForLines(["Pending: false", "Function form pending: false"])
      await page.click("Add no JS")
      await page.waitForText("Function form pending: true")
      await page.waitForLines(["Function form pending: false", "Pending: false"], ["Last: none"])
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )
})
