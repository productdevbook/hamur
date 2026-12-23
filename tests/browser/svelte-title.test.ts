import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

browserDescribe("a title in svelte:head", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("svelte-title", "svelte-title")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "svelte-title", origin: () => server!.origin, output: () => server?.output() ?? "" }
  const titles = async (path: string) =>
    (await (await fetch(new URL(path, server!.origin), { headers: { accept: "text/html" } })).text()).match(
      /<title>.*?<\/title>/g,
    )
  const shown = (page: Page, title: string) =>
    page.waitFor(
      () => page.evaluate<string>("document.title"),
      (now) => now === title,
      `the title ${title}`,
    )

  browserTest("is the only title of an error page and of a page", target, async (page) => {
    expect(await titles("/missing")).toEqual(["<title>404 &amp; lost · Shop</title>"])
    expect(await titles("/about")).toEqual(["<title>About · Shop</title>"])
    expect(await titles("/")).toEqual(["<title>Site · Shop</title>"])
    await page.goto("/missing")
    await page.settle()
    await shown(page, "404 & lost · Shop")
    expect(await page.evaluate<number>("document.head.querySelectorAll('title').length")).toBe(1)
  })

  browserTest("stays the title of its page through client navigations", target, async (page) => {
    await page.goto("/")
    await page.click("About")
    await page.waitForText("Us")
    await page.settle()
    await shown(page, "About · Shop")
    await page.click("More")
    await page.waitFor(
      () => page.evaluate<string>("document.querySelector('meta[name=count]').content"),
      (count) => count === "1",
      "the meta of useHead",
    )
    await shown(page, "About · Shop")
    await page.click("Rename")
    await shown(page, "About us · Shop")
    await page.click("Broken")
    await page.waitForText("Lost")
    await page.settle()
    await shown(page, "410 & lost · Shop")
    await page.click("Home")
    await page.waitForText("Start")
    await page.settle()
    await shown(page, "Site · Shop")
    expect(page.documents).toHaveLength(1)
  })
})
