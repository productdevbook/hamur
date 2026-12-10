import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const ISLAND = `hamur-island[component$="islands/html/Counter"]`

/** Counts each island element that leaves the document, from the document's start. */
const recordRemovedIslands = (page: Page) =>
  page.session.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `globalThis.__removedIslands = 0; new MutationObserver((records) => { for (const record of records) for (const node of record.removedNodes) if (node.nodeType === 1 && (node.localName === "hamur-island" || node.querySelector("hamur-island"))) globalThis.__removedIslands++ }).observe(document, { childList: true, subtree: true })`,
  })

const sentHTML = (page: Page) =>
  page.evaluate<string | null>(
    `fetch(location.href).then((response) => response.text()).then((text) => new DOMParser().parseFromString(text, "text/html").querySelector(${JSON.stringify(ISLAND)})?.innerHTML ?? null)`,
  )

const live = (page: Page) =>
  page.evaluate<{ html: string; ssr: boolean; uid: string | null } | null>(
    `((island) => island && { html: island.innerHTML, ssr: island.hasAttribute("ssr"), uid: island.getAttribute("uid") })(document.querySelector(${JSON.stringify(ISLAND)}))`,
  )

browserDescribe("an island the host page makes again", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-recreated", "islands-recreated")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-recreated", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest(
    "a visible island below the fold keeps its server HTML when React renders its boundary again, then hydrates in view",
    target,
    async (page) => {
      await page.viewport(390, 844)
      await recordRemovedIslands(page)
      await page.goto("/")
      const sent = await sentHTML(page)
      expect(sent).toContain("Below 1")
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `globalThis.__removedIslands > 0 && document.querySelector("h1").textContent === "Started" && Boolean(document.querySelector(${JSON.stringify(ISLAND)}))`,
          ),
        Boolean,
        "React to render the island's boundary again",
      )
      const chunk = await page.evaluate<string>(
        `new URL(JSON.parse(document.querySelector('script[type="importmap"]').textContent).imports["#hamur-chunk/islands/html/Counter"], location.href).href`,
      )
      const kept = { html: sent!, ssr: true, uid: "i0" }
      await page.waitFor(
        () => live(page),
        (island) => Bun.deepEquals(island, kept),
        "the island made again to hold the server's HTML",
      )
      await Bun.sleep(300)
      expect(page.requests.includes(chunk)).toBe(false)
      expect(await live(page)).toEqual(kept)
      await page.evaluate(`document.querySelector(${JSON.stringify(ISLAND)}).scrollIntoView({ block: "center" })`)
      await page.waitFor(
        () =>
          page.evaluate<string | null>(
            `(() => { const button = document.getElementById("html-counter"); if (!button) return null; button.click(); return button.textContent; })()`,
          ),
        (text) => text !== null && text !== "Below 1",
        "the island to hydrate in view",
      )
      expect(page.requests.includes(chunk)).toBe(true)
      expect(page.problems()).toEqual([])
    },
  )
})
