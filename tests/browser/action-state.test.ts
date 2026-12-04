import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview } from "./runner.ts"

browserDescribe("K57 form handlers on useAction", () => {
  eachPreview((library, target) => {
    if (library !== "react") return

    browserTest(
      "useAction with Form action={fn} adds a todo through the stub, with pending, one function request and no document request",
      target,
      async (page) => {
        await page.goto("/actionstate")
        await page.waitForLines(["Count: 0", "Pending: false"])
        const from = page.requests.length
        await page.click("Add state")
        await page.waitForText("Pending: true")
        await page.waitForLines(["Pending: false"], ["Count: 0"])
        const items = await page.evaluate<string[]>(
          `[...document.querySelectorAll("li")].map((item) => item.textContent.trim())`,
        )
        expect(items.at(-1)).toBe("from state")
        expect(page.requests.slice(from).filter((url) => new URL(url).pathname.startsWith("/_hamur/fn/"))).toHaveLength(
          1,
        )
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "with JavaScript off the same form posts to its page with ?_fn=<id>, and the page's useAction shows the function's result",
      target,
      async (page) => {
        await page.session.send("Emulation.setScriptExecutionDisabled", { value: true })
        try {
          await page.gotoScriptFree("/actionstate")
          const count = async () => Number((await page.text()).match(/^Count: (\d+)$/m)![1])
          const before = await count()
          const action = await page.evaluate<string>(`document.querySelector("form").getAttribute("action")`)
          expect(action).toMatch(/^\/actionstate\?_fn=[0-9a-f]{16}$/)
          const from = page.documents.length
          await page.click("Add state")
          await page.waitFor(
            async () => page.documents.length,
            (length) => length > from,
            "the document request of the post",
          )
          await page.waitFor(count, (value) => value > before, "the todo in the list")
          expect(await page.path()).toBe("/actionstate")
          expect(
            (
              await page.evaluate<string[]>(
                `[...document.querySelectorAll("li")].map((item) => item.textContent.trim())`,
              )
            ).at(-1),
          ).toBe("from state")
        } finally {
          await page.session.send("Emulation.setScriptExecutionDisabled", { value: false })
        }
      },
    )

    browserTest(
      "a native post with JavaScript on renders the result through payload.handlerState and the page hydrates with it, without a mismatch",
      target,
      async (page) => {
        await page.goto("/actionstate")
        const before = Number((await page.text()).match(/^Count: (\d+)$/m)![1])
        await page.evaluate(`document.querySelector("form").submit()`)
        await page.waitFor(
          async () => page.documents.length,
          (length) => length === 2,
          "the document request of the native post",
        )
        await page.settle()
        await page.waitFor(
          async () => Number((await page.text()).match(/^Count: (\d+)$/m)![1]),
          (value) => value > before,
          "the result in the list",
        )
        await page.waitForText("Pending: false")
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a second post lists both todos", target, async (page) => {
      await page.goto("/actionstate")
      await page.click("Add state")
      await page.waitFor(
        async () => (await page.text()).match(/^Count: (\d+)$/m)?.[1],
        (count) => Number(count) >= 1,
        "the first todo",
      )
      const first = Number((await page.text()).match(/^Count: (\d+)$/m)![1])
      await page.waitForText("Pending: false")
      await page.click("Add state")
      await page.waitForText(`Count: ${first + 1}`)
      expect(page.problems()).toEqual([])
    })
  })
})
