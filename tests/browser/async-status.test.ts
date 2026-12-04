import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile, type Page } from "./runner.ts"

const countRequests = (page: Page, path: string) =>
  page.evaluate<number>(
    `performance.getEntriesByType("resource").filter((entry) => new URL(entry.name).pathname === ${JSON.stringify(path)}).length`,
  )
const recordLines = (page: Page, prefix: string) =>
  page.evaluate(`(() => {
    const seen = (window.__lines = []);
    const record = () => {
      const line = document.body.innerText.split("\\n").map((text) => text.trim()).find((text) => text.startsWith(${JSON.stringify(prefix)}));
      if (line && seen.at(-1) !== line) seen.push(line);
    };
    new MutationObserver(record).observe(document.body, { subtree: true, childList: true, characterData: true });
  })()`)
const recorded = (page: Page) => page.evaluate<string[]>("window.__lines.splice(0)")

browserDescribe("async-data status on the server and while hydrating", () => {
  eachPreview((library, target) => {
    if (pageFile(library, "lazy")) {
      browserTest(
        "K38 · /lazy hydrates its lazy useFetch from the server's data, and a navigation shows pending first",
        target,
        async (page) => {
          await page.goto("/lazy")
          await page.waitForText("Lazy: success slow")
          await Bun.sleep(300)
          expect(await countRequests(page, "/api/slow")).toBe(0)
          await page.goto("/about")
          await recordLines(page, "Lazy:")
          await page.click("Lazy")
          await page.waitForText("Lazy: success slow")
          expect(await recorded(page)).toEqual(["Lazy: pending none", "Lazy: success slow"])
          expect(page.documents).toHaveLength(2)
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "lazy-fetch")) {
      browserTest(
        "/lazy-fetch hydrates useLazyFetch from the server's data, and a navigation shows pending first and does not wait for the data",
        target,
        async (page) => {
          await page.goto("/lazy-fetch")
          await page.waitForText("Lazy fetch: success pending=false slow")
          await Bun.sleep(300)
          expect(await countRequests(page, "/api/slow")).toBe(0)
          await page.goto("/about")
          await recordLines(page, "Lazy fetch:")
          await page.click("LazyFetch")
          await page.waitForText("Lazy fetch: success pending=false slow")
          expect(await recorded(page)).toEqual([
            "Lazy fetch: pending pending=true none",
            "Lazy fetch: success pending=false slow",
          ])
          expect(page.documents).toHaveLength(2)
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "created")) {
      browserTest(
        "/created hydrates the createUseFetch data without a request, and a navigation sends the default header",
        target,
        async (page) => {
          await page.goto("/created")
          await page.waitForText("Created: 1 pending=false")
          await Bun.sleep(300)
          expect(await countRequests(page, "/api/xk")).toBe(0)
          await page.goto("/about")
          await recordLines(page, "Created:")
          await page.click("Created")
          await page.waitForText("Created: 1 pending=false")
          const lines = await recorded(page)
          expect(lines.at(-1)).toBe("Created: 1 pending=false")
          // react suspends instead of showing pending.
          if (library !== "react") expect(lines[0]).toBe("Created: loading pending=true")
          expect(await countRequests(page, "/api/xk")).toBe(1)
          expect(page.documents).toHaveLength(2)
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "pending") && library !== "html") {
      browserTest(
        "/pending: pending is true while a refresh runs, false after an error, and false when clear() aborts the run",
        target,
        async (page) => {
          await page.goto("/pending")
          await page.waitForText("Slow: success pending=false")
          await page.waitForText("Fail: error pending=false")
          await recordLines(page, "Slow:")
          await page.click("Refresh slow")
          await page.waitForText("Slow: pending pending=true")
          await page.waitForText("Slow: success pending=false")
          expect(await recorded(page)).toEqual(["Slow: pending pending=true", "Slow: success pending=false"])
          await page.click("Refresh slow")
          await page.waitForText("Slow: pending pending=true")
          await page.click("Clear slow")
          await page.waitForText("Slow: idle pending=false")
          await Bun.sleep(500)
          expect(await recorded(page)).toEqual(["Slow: pending pending=true", "Slow: idle pending=false"])
          expect(page.problems((entry) => /nope/.test(entry.text))).toEqual([])
        },
      )
    }

    if (pageFile(library, "client-only")) {
      browserTest(
        "K39 · /client-only hydrates idle, then its server: false useFetch runs once and shows the data",
        target,
        async (page) => {
          await page.goto("/client-only")
          await page.waitForText("ClientOnly: success 42")
          await Bun.sleep(300)
          expect(await countRequests(page, "/api/n")).toBe(1)
          await page.goto("/about")
          await page.click("Client only")
          await page.waitForText("ClientOnly: success 42")
          expect(page.documents).toHaveLength(2)
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "head-data")) {
      const headNow = (page: Page) =>
        page.evaluate<string[]>(
          `[document.title, document.querySelector("meta[name=description]")?.getAttribute("content") ?? ""]`,
        )
      browserTest(
        "K41 · /head-data keeps the server's title and description after hydration and on a client navigation",
        target,
        async (page) => {
          await page.goto("/head-data")
          await page.waitForText("Head data: 42")
          await Bun.sleep(300)
          expect(await headNow(page)).toEqual(["Data 42 · Conformance", "seo-42"])
          await page.goto("/about")
          await page.click("Head data")
          await page.waitForText("Head data: 42")
          await page.waitFor(
            () => headNow(page),
            (head) => head[0] === "Data 42 · Conformance" && head[1] === "seo-42",
            "the head from the fetched data",
          )
          expect(page.documents).toHaveLength(2)
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "reader") && library !== "html") {
      browserTest("K40 · /reader shows its data again after Toggle twice, with no request", target, async (page) => {
        await page.goto("/reader")
        await page.waitForText("Reader: 42")
        const before = await countRequests(page, "/api/n")
        await page.click("Toggle")
        await page.waitForNoText("Reader: 42")
        await Bun.sleep(100)
        await page.click("Toggle")
        await page.waitForText("Reader: 42")
        await Bun.sleep(300)
        expect(await countRequests(page, "/api/n")).toBe(before)
        expect(page.problems()).toEqual([])
      })
    }
  })
})
