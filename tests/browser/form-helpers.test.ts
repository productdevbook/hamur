import { expect } from "bun:test"
import { browserDescribe, browserTest, doorId, eachPreview, type Page } from "./runner.ts"

const control = (page: Page, name: string) =>
  page.evaluate<{ value: string; invalid: string | null; focused: boolean } | null>(
    `(() => { const el = document.querySelector('[name="${name}"]'); return el ? { value: el.value, invalid: el.getAttribute("aria-invalid"), focused: document.activeElement === el } : null; })()`,
  )

const scripts = (page: Page, disabled: boolean) =>
  page.session.send("Emulation.setScriptExecutionDisabled", { value: disabled })

browserDescribe("form field helpers and the function state", () => {
  eachPreview((library, target) => {
    browserTest(
      "a failed native post renders aria-invalid and the posted value in the email field, and the page hydrates with them",
      target,
      async (page) => {
        await page.goto("/signup")
        expect(await control(page, "email")).toMatchObject({ value: "", invalid: null })
        await page.evaluate(
          `document.querySelector("input[name=email]").value = "bad@x.io"; document.querySelector("form[data-hamur-form]").submit()`,
        )
        await page.waitFor(
          async () => page.documents.length,
          (count) => count === 2,
          "the document request of the native post",
        )
        await page.settle()
        await page.waitForLines(["Signup", "Email: Email is invalid"])
        expect(await control(page, "email")).toMatchObject({ value: "bad@x.io", invalid: "true" })
        expect(page.problems((entry) => entry.text.includes("status of 400"))).toEqual([])
      },
    )

    browserTest(
      "a client submission with an issue sets aria-invalid on the field and shows the issue, with one handler call",
      target,
      async (page) => {
        await page.goto("/signup")
        await page.evaluate(`document.querySelector("input[name=email]").value = "bad@x.io"`)
        await page.click("Join")
        await page.waitForText("Email: Email is invalid")
        expect(await control(page, "email")).toMatchObject({ value: "bad@x.io", invalid: "true" })
        await page.evaluate(`document.querySelector("input[name=email]").value = "a@b.com"`)
        await page.click("Join")
        await page.waitForLines(["Joined: yes"], ["Email: Email is invalid"])
        expect((await control(page, "email"))?.invalid).toBeNull()
        expect(page.documents).toHaveLength(library === "html" ? 3 : 1)
        expect(page.problems((entry) => entry.text.includes("status of 400"))).toEqual([])
      },
    )

    browserTest(
      "each todo form posts to its own instance and a post of the second sets pending on its row only",
      target,
      async (page) => {
        await page.goto("/todoforms")
        const actions = await page.evaluate<string[]>(
          `[...document.querySelectorAll("form[data-hamur-form]")].map((form) => form.getAttribute("action"))`,
        )
        expect(actions).toEqual([1, 2, 3].map((n) => `/todoforms?_fn=${doorId("actionTodoforms")}:${n}`))
        if (library === "html") return
        await page.click("Save 2")
        await page.waitForLines(["Row 1 pending: false", "Row 2 pending: true", "Row 3 pending: false"])
        await page.waitForLines(["Row 1 pending: false", "Row 2 pending: false", "Row 3 pending: false"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    if (library !== "html") {
      browserTest(
        "with JavaScript on a Form action={fn} calls the function through the stub: no document request, its value in useAction(fn).state, the list refreshed",
        target,
        async (page) => {
          await page.goto("/useaction")
          const before = Number((await page.text()).match(/^Todos: (\d+)$/m)![1])
          const from = page.requests.length
          await page.waitForText("Function form pending: false")
          await page.click("Add no JS")
          await page.waitForText("Function form pending: true")
          await page.waitForLines([`Last: ${before + 1}`, `Todos: ${before + 1}`, "Function form pending: false"])
          const sent = page.requests
            .slice(from)
            .filter(
              (url) =>
                new URL(url).pathname.startsWith("/_hamur/fn/") &&
                new URL(url).pathname !== `/_hamur/fn/${doorId("loadUseaction")}`,
            )
          expect(sent).toHaveLength(1)
          expect(page.documents).toHaveLength(1)
          expect(
            (
              await page.evaluate<string[]>(
                `[...document.querySelectorAll("li")].map((item) => item.textContent.trim())`,
              )
            ).at(-1),
          ).toBe("nojs")
          expect(page.problems()).toEqual([])
        },
      )
    }

    browserTest(
      "with JavaScript off a Form action={fn} post answers 303 back to the page and useAction shows the function's result",
      target,
      async (page) => {
        await scripts(page, true)
        try {
          await page.gotoScriptFree("/useaction")
          const before = Number((await page.text()).match(/^Todos: (\d+)$/m)![1])
          await page.waitForLines(["Last: none"])
          const from = page.documents.length
          await page.click("Add no JS")
          await page.waitFor(
            async () => page.documents.length,
            (count) => count > from,
            "the document request of the post",
          )
          await page.waitForLines([`Last: ${before + 1}`, `Todos: ${before + 1}`])
          expect(await page.path()).toBe("/useaction")
        } finally {
          await scripts(page, false)
        }
      },
    )
  })
})
