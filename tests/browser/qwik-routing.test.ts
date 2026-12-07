import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, type Page } from "./runner.ts"

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-routing", origin: () => server!.origin, output: () => server?.output() ?? "" }

/** Starts the app's client the way a visitor does, with a hover on a link. */
async function startClient(page: Page): Promise<void> {
  const { x, y } = await page.evaluate<{ x: number; y: number }>(`(() => {
    const rect = document.querySelector("#about-link").getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`)
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y })
  await page.waitFor(() => page.evaluate<boolean>("Boolean(history.state?.hamurKey)"), Boolean, "the client to start")
}

const attribute = (page: Page, selector: string, name: string) =>
  page.evaluate<string | null>(
    `document.querySelector(${JSON.stringify(selector)})?.getAttribute(${JSON.stringify(name)}) ?? null`,
  )

browserDescribe("qwik · routing", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-routing", "qwik-routing")
  }, 180_000)

  browserTest(
    "a Link click navigates with no document request and the links follow the page on screen",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Home page", "Route: /"])
      expect(await attribute(page, "#home-link", "class")).toBe("router-link-active here")
      await page.click("About")
      await page.waitForLines(["About page", "Route: /about"], ["Home page"])
      expect(await page.path()).toBe("/about")
      await page.waitFor(
        () => attribute(page, "#about-link", "class"),
        (value) => value === "on router-link-exact-active",
        "the about link's class",
      )
      expect(await attribute(page, "#home-link", "aria-current")).toBe(null)
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a handler that captured useRouter() navigates through the resumed client", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Home page"])
    await page.click("Router to about")
    await page.waitForLines(["About page"], ["Home page"])
    expect(await page.path()).toBe("/about")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("a named outlet renders its slot's chain after a navigation", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Home page"])
    await page.click("Open A")
    await page.waitForLines(["Main A", "Team A from dash"], ["Home page", "Team index"])
    await page.click("Open Settings")
    await page.waitForLines(["Main Settings", "Team A from dash"], ["Main A", "Team default"])
    expect(await page.path()).toBe("/dash/settings")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("Form sends its get form through the started client's navigator", target, async (page) => {
    await page.gotoScriptFree("/form")
    await page.waitForLines(["Form page", "Query: none"])
    await startClient(page)
    await page.click("Search")
    await page.waitForLines(["Query: hamur"])
    expect(new URL(await page.evaluate<string>("location.href")).search).toBe("?q=hamur")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("useSearch's set navigates to the page with the new search", target, async (page) => {
    await page.gotoScriptFree("/items/7")
    await page.waitForLines(["Page: none"])
    await page.click("Next page")
    await page.waitForLines(["Page: 2"])
    expect(await page.evaluate<string>("location.search")).toBe("?page=2")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "the loading indicator shows, useLinkStatus is pending and the route announcer speaks on a slow navigation",
    target,
    async (page) => {
      await page.gotoScriptFree("/links")
      await page.waitForLines(["Links page", "Slow idle"])
      await page.click("Slow idle")
      await page.waitForLines(["Slow pending"])
      await page.waitFor(
        () => page.evaluate<string>(`document.querySelector("[data-hamur-loading-indicator]").style.opacity`),
        (opacity) => opacity === "1",
        "the loading indicator to show",
      )
      await page.waitForLines(["Slow page"], ["Links page"])
      await page.waitFor(
        () => page.evaluate<string>(`document.querySelector("[data-hamur-route-announcer]").textContent`),
        (message) => message.trim().length > 0,
        "the route announcer's message",
      )
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )
})
