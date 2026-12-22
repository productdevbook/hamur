import { afterAll, beforeAll, describe, expect } from "bun:test"
import { functionInputHash } from "../../packages/hamur/src/shared/function-hash.ts"
import {
  browserDescribe,
  browserTest,
  editFile,
  eachPreview,
  generateAndPreview,
  SERVER_TIMEOUT,
  STATEFUL,
  type Page,
} from "./runner.ts"
import { NOT_STATIC } from "../utils/pages.ts"

const doorId = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)
const functions = (page: Page, from = 0) =>
  page.requests
    .slice(from)
    .map((url) => new URL(url).pathname)
    .filter((path) => path.startsWith("/_hamur/fn/"))
const notes = async (page: Page) => Number((await page.text()).match(/^Notes: (\d+)$/m)![1])

browserDescribe("K71 – K76 the data split", () => {
  eachPreview((library, target) => {
    if (library !== "html") {
      browserTest(
        "K71 · a useAction success refreshes the page's read: one POST and one GET of the list, no data request",
        target,
        async (page) => {
          await page.goto("/k71")
          const before = await notes(page)
          const from = page.requests.length
          await page.click("Add note")
          await page.waitForLines([`Notes: ${before + 1}`])
          await page.settle()
          expect(functions(page, from)).toEqual([`/_hamur/fn/${doorId("k71Add")}`, `/_hamur/fn/${doorId("k71List")}`])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "K71 · a handler that calls refresh() answers the list in its own answer: one POST, no GET",
        target,
        async (page) => {
          await page.goto("/k71")
          const before = await notes(page)
          const from = page.requests.length
          await page.click("Add fresh note")
          await page.waitForLines([`Notes: ${before + 1}`])
          await page.settle()
          expect(functions(page, from)).toEqual([`/_hamur/fn/${doorId("k71AddFresh")}`])
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("K75 · refresh() of a GET handler's entry is one GET of its URL", target, async (page) => {
        await page.goto("/k75")
        await page.waitForText("Hello: world")
        await page.settle()
        const from = page.requests.length
        await page.click("Refresh")
        await page.waitFor(
          async () => functions(page, from),
          (calls) => calls.length >= 1,
          "the request of refresh()",
        )
        await page.settle()
        expect(functions(page, from)).toEqual([`/_hamur/fn/${doorId("k75Hello")}`])
        expect(page.problems()).toEqual([])
      })
    }

    browserTest(
      "K72 · hydration makes no call, and a changed input is one call for the new input",
      target,
      async (page) => {
        await page.goto("/k72")
        await page.waitForText("Item: a")
        await page.settle()
        expect(functions(page)).toEqual([])
        await page.click("Item b")
        await page.waitForText("Item: b")
        await page.settle()
        expect(functions(page)).toEqual([`/_hamur/fn/${doorId("k72Item")}`])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K73 · a client navigation to a page whose data call redirects lands on /about and replaces the entry",
      target,
      async (page) => {
        await page.goto("/k72")
        await page.waitForText("Item: a")
        await page.click("Go away")
        await page.waitForPage("About", "/about")
        await page.evaluate("history.back()")
        await page.waitForPage("K72", "/k72")
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("K73 · opening /k73 follows the document redirect to /about", target, async (page) => {
      await page.goto("/k73")
      await page.waitForPage("About", "/about")
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "K74 · a page importing from #server shows the answer and hydrates without a call",
      target,
      async (page) => {
        await page.goto("/k74")
        await page.waitForText("Greeting: hello k74")
        await page.settle()
        expect(functions(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("K75 · the page that imports the handler shows the value the route answers", target, async (page) => {
      await page.goto("/k75")
      await page.waitForText("Hello: world")
      expect(await page.evaluate<string>(`fetch("/v1/k75/world").then((response) => response.text())`)).toBe(
        '{"hello":"world"}',
      )
      expect(page.problems()).toEqual([])
    })

    if (library !== "html") {
      browserTest(
        "K76 · with JavaScript a fail() from Form action={fn} shows its data with no document request, and a named post shows the value",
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
    }

    browserTest(
      "K76 · without JavaScript the native post answers a document that shows the same data",
      target,
      async (page) => {
        await page.goto("/k76")
        await page.waitForText("Failure: none")
        await page.evaluate(`document.querySelector("form[data-hamur-form] input[name=name]").form.submit()`)
        await page.waitFor(
          async () => page.documents.length,
          (count) => count >= 2,
          "the document request of the post",
        )
        await page.settle()
        await page.waitForLines(["Failure: 422 Name is required", "Result: none"])
        expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
      },
    )
  })
})

browserDescribe("K75 on the static preset", () => {
  for (const library of STATEFUL)
    describe(`conformance-${library} · generate`, () => {
      let server: Awaited<ReturnType<typeof generateAndPreview>> | undefined
      beforeAll(
        async () =>
          void (server = await generateAndPreview(
            library,
            "k75-static",
            (root) =>
              editFile(root, "hamur.config.ts", (source) =>
                source.replace(
                  "export default defineConfig(() => ({",
                  `export default defineConfig(() => ({\n  prerender: { failOnError: false },\n  ignore: ${JSON.stringify(NOT_STATIC)},`,
                ),
              ),
            ["k75"],
          )),
        SERVER_TIMEOUT,
      )
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-k75-static`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        `K75 · static · ${library} · refresh() of a GET handler reads its file, never the endpoint`,
        target,
        async (page) => {
          await page.goto("/k75")
          await page.waitForText("Hello: world")
          await page.settle()
          const from = page.requests.length
          await page.click("Refresh")
          await page.waitFor(
            async () => functions(page, from),
            (calls) => calls.length >= 1,
            "the request of refresh()",
          )
          await page.settle()
          expect(functions(page, from)).toEqual([
            `/_hamur/fn/${doorId("k75Hello")}/${functionInputHash({ name: "world" })}.json`,
          ])
          expect(page.problems()).toEqual([])
        },
      )
    })
})
