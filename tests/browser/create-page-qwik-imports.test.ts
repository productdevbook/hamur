import { expect, test } from "bun:test"
import { createPage } from "../../packages/hamur/src/test/index.ts"
import { qwikPagesEnabled, setupQwikFixture, textBecomes } from "./create-page-qwik.ts"
import { TEST_TIMEOUT } from "./runner.ts"

await setupQwikFixture("qwik-imports")

test.skipIf(!qwikPagesEnabled())(
  "a #app/ and a #shared/ import work in the component's body and in the handler and task Qwik splits out of it",
  async () => {
    const page = await createPage("/", { wait: "load" })
    try {
      expect(await page.text("#body")).toBe("Body: app body, shared body")
      expect(await page.text("#task")).toBe("Task: none")
      await page.click("#click")
      expect(await textBecomes(page, "#click", "Click: app click, shared click")).toBe("Click: app click, shared click")
      expect(await textBecomes(page, "#task", "Task: app task shared task")).toBe("Task: app task shared task")
      expect(await page.text("#dotted-body")).toBe("Dotted body")
      await page.click("#dotted-click")
      expect(await textBecomes(page, "#dotted-click", "Dotted click: app click, shared click")).toBe(
        "Dotted click: app click, shared click",
      )
      expect(await textBecomes(page, "#dotted-task", "Dotted task: app task shared task")).toBe(
        "Dotted task: app task shared task",
      )
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)

test.skipIf(!qwikPagesEnabled())(
  "a dynamic import and a re-export through #app/ and #shared/ work in a handler of a catch-all page",
  async () => {
    const page = await createPage("/items/a/b", { wait: "load" })
    try {
      await page.click("#rest")
      expect(await textBecomes(page, "#rest", "Rest: app dyn shared dyn")).toBe("Rest: app dyn shared dyn")
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)
