import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile, type Page } from "./runner.ts"

const calls = async (page: Page) => {
  const line = await page.waitFor(
    () => page.text(),
    (text) => /^Calls: \d+$/m.test(text),
    "a line Calls: <n>",
  )
  return Number(/^Calls: (\d+)$/m.exec(line)![1])
}
const countRequests = (page: Page, path = "/api/count") =>
  page.evaluate<number>(
    `performance.getEntriesByType("resource").filter((entry) => new URL(entry.name).pathname === ${JSON.stringify(path)}).length`,
  )
const recordStatuses = (page: Page) =>
  page.evaluate(`(() => {
    const seen = (window.__statuses = []);
    const record = () => {
      const status = /^Status: (\\w+)$/m.exec(document.body.innerText)?.[1];
      if (status && seen.at(-1) !== status) seen.push(status);
    };
    new MutationObserver(record).observe(document.body, { subtree: true, childList: true, characterData: true });
  })()`)
const statuses = (page: Page) => page.evaluate<string[]>("window.__statuses.splice(0)")

browserDescribe("component data", () => {
  eachPreview((library, target) => {
    if (pageFile(library, "watch-search"))
      browserTest("a new search key and watch value start one read", target, async (page) => {
        await page.goto("/watch-search")
        await page.click("Search again")
        await page.waitForLines(["b1"])
        await page.settle()
        expect(await page.text()).toContain("b1")
        expect(page.problems()).toEqual([])
      })

    if (library === "svelte")
      browserTest("reevaluating the same search key leaves unrelated watch sources alone", target, async (page) => {
        await page.goto("/watch-search")
        await page.click("Pad category")
        await page.settle()
        await page.click("Refresh filters")
        await page.waitForLines(["a1"])
        expect(page.problems()).toEqual([])
      })

    if (["solid", "svelte", "vue"].includes(library))
      browserTest("a watch notification with the same object refreshes the search", target, async (page) => {
        await page.goto("/watch-search")
        await page.click("Refresh filters")
        await page.waitForLines(["a1"])
        expect(page.problems()).toEqual([])
      })

    if (pageFile(library, "async")) {
      browserTest(
        "K15 · /async hydrates with the server's useFetch data and no /api/async request",
        target,
        async (page) => {
          await page.goto("/async")
          await page.waitForText("Async: from-api")
          await Bun.sleep(300)
          expect(await countRequests(page, "/api/async")).toBe(0)
          expect(page.problems()).toEqual([])
        },
      )
    }

    // react suspends instead of showing pending.
    if (pageFile(library, "calls") && library !== "react") {
      browserTest(
        "useFetch is pending from the first render of a client navigation, never idle, and a revisit starts pending",
        target,
        async (page) => {
          await page.goto("/about")
          await recordStatuses(page)
          await page.click("Calls")
          await page.waitForText("Status: success")
          expect(await statuses(page)).toEqual(["pending", "success"])
          await page.click("About")
          await page.waitForPage("About", "/about")
          await statuses(page)
          await page.click("Calls")
          await page.waitForText("Status: success")
          expect(await statuses(page)).toEqual(["pending", "success"])
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "calls") && library !== "react") {
      browserTest("useFetch shows pending before an answer that is there at once", target, async (page) => {
        await page.goto("/about")
        await page.evaluate(`(() => {
          const { fetch } = window
          window.fetch = Object.assign(
            (input, init) =>
              String(input?.url ?? input).includes("/api/count")
                ? Promise.resolve(Response.json({ calls: 7 }))
                : fetch(input, init),
            fetch,
          )
        })()`)
        await recordStatuses(page)
        await page.click("Calls")
        await page.waitForText("Calls: 7")
        await page.waitForText("Status: success")
        expect(await statuses(page)).toEqual(["pending", "success"])
        expect(page.problems()).toEqual([])
      })
    }

    if (!pageFile(library, "calls") || library === "html") return

    browserTest(
      "K29 · useFetch runs again when its page mounts after a navigation, getCachedData keeps the store's data",
      target,
      async (page) => {
        await page.goto("/calls")
        const first = await calls(page)
        await Bun.sleep(300)
        expect(await countRequests(page)).toBe(0)
        expect(await calls(page)).toBe(first)
        const before = await countRequests(page)
        await page.click("About")
        await page.waitForPage("About", "/about")
        await page.click("Calls")
        await page.waitForPage("Calls", "/calls")
        await page.waitForText(`Calls: ${first + 1}`)
        expect(await countRequests(page)).toBe(before + 1)

        await page.goto("/calls-cached")
        const cached = await calls(page)
        await page.click("About")
        await page.waitForPage("About", "/about")
        const requests = await countRequests(page)
        await page.click("Calls cached")
        await page.waitForPage("Calls cached", "/calls-cached")
        await Bun.sleep(300)
        expect(await calls(page)).toBe(cached)
        expect(await countRequests(page)).toBe(requests)
        expect(page.documents).toHaveLength(2)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
