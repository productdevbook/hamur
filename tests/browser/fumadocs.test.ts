import { afterAll, beforeAll, expect } from "bun:test"
import { linkFixtureDeps } from "../utils/vite-compat.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const activeItems = (page: Page) =>
  page.evaluate<string[]>(`[...new Set(
    [...document.querySelectorAll('a[data-active="true"]')]
      .filter((link) => link.offsetParent !== null)
      .map((link) => link.textContent.trim()),
  )]`)

const clickItem = (page: Page, text: string) =>
  page.evaluate<boolean>(`(() => {
    const link = [...document.querySelectorAll("a")].find((node) => node.offsetParent !== null && node.textContent.trim() === ${JSON.stringify(text)});
    if (!link) return false;
    link.click();
    return true;
  })()`)

browserDescribe("@hamur/fumadocs · HamurProvider", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  const target = { label: "fumadocs-react", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => {
    server = await previewFixture("fumadocs-react", "c1963", (root) => linkFixtureDeps(root, "fumadocs-react"))
  }, SERVER_TIMEOUT)
  afterAll(() => void server?.stop())

  browserTest(
    "the sidebar of a docs page marks the current page, and a click on another item moves the mark without a document request",
    target,
    async (page) => {
      await page.goto("/docs")
      await page.waitForText("Page: Introduction")
      expect(await activeItems(page)).toEqual(["Introduction"])

      expect(await clickItem(page, "Installation")).toBe(true)
      await page.waitForText("Page: Installation")
      await page.waitFor(
        () => activeItems(page),
        (items) => items.length === 1 && items[0] === "Installation",
        "Installation to be the active sidebar item",
      )
      expect(await page.path()).toBe("/docs/install")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a document request for a docs page renders the sidebar with an active item", target, async () => {
    const response = await fetch(new URL("/docs/usage", server!.origin), { headers: { accept: "text/html" } })
    const html = await response.text()
    expect(html).toContain("Page: Usage")
    expect(html).toContain('data-active="true"')
  })
})
