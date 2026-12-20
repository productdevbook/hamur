import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("an app whose every document is an island page", () => {
  let site: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => void (site = await previewFixture("islands-alone-html", "islands-alone")), SERVER_TIMEOUT)
  afterAll(() => site?.stop())
  const target = { label: "islands-alone-html", origin: () => site!.origin, output: () => site?.output() ?? "" }

  browserTest("the island hydrates, the client plugin runs and the service worker registers", target, async (page) => {
    await page.gotoScriptFree("/")
    const text = await page.waitFor(
      () =>
        page.evaluate<string>(
          `(() => { const button = document.getElementById("counter"); button.click(); return button.textContent; })()`,
        ),
      (shown) => shown !== "Likes 0",
      "the island to hydrate",
    )
    expect(text).toMatch(/^Likes [1-9]\d*$/)
    expect(await page.evaluate<string>("document.documentElement.dataset.plugin")).toBe("ALONE_PLUGIN")
    await page.waitFor(
      () =>
        page.evaluate<boolean>(
          `navigator.serviceWorker.getRegistration().then((registration) => registration !== undefined)`,
        ),
      Boolean,
      "a service worker registration",
    )
    expect(page.problems()).toEqual([])
  })
})
