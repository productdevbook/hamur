import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const MISMATCH = /mismatch|hydrat/i

browserDescribe("rewrites keep the URL and render the target", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  const target = { label: "react-c536", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => {
    server = await previewFixture("rewrites-react", "c536")
  }, SERVER_TIMEOUT)
  afterAll(() => void server?.stop())

  browserTest(
    "a click to /old/a renders new/[x] without a document load; the address bar keeps /old/a",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitForLines(["Home", "Path /"])
      await Bun.sleep(300)
      await page.click("Old a")
      await page.waitForLines(["New a", "Path /new/a", "Mask /old/a"])
      expect(await page.path()).toBe("/old/a")
      expect(page.documents).toHaveLength(1)
      expect(await page.evaluate<boolean>(`history.state?.hamurMask === undefined`)).toBe(true)
    },
  )

  browserTest("/old/a from the address bar hydrates the target with the mask and no mismatch", target, async (page) => {
    await page.goto("/old/a")
    await page.waitForLines(["New a", "Path /new/a", "Mask /old/a"])
    await Bun.sleep(300)
    expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
    expect(await page.path()).toBe("/old/a")
    await page.click("Home")
    await page.waitForLines(["Home", "Path /"])
    expect(page.documents).toHaveLength(1)
  })

  browserTest(
    "a click to /admin runs its middleware's rewrite and shows the login page at /admin",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitForLines(["Home"])
      await Bun.sleep(300)
      await page.click("Admin")
      await page.waitForLines(["Login", "Path /login", "Mask /admin"])
      expect(await page.path()).toBe("/admin")
      expect(page.documents).toHaveLength(1)
    },
  )
})

browserDescribe("the reroute file maps URLs on both sides", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  const target = { label: "react-c537", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => {
    server = await previewFixture("rewrites-react", "c537")
  }, SERVER_TIMEOUT)
  afterAll(() => void server?.stop())

  browserTest(
    "a click to /de/ueber-uns renders about without a document load; the address bar keeps the URL",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitForLines(["Home", "Path /"])
      await Bun.sleep(300)
      await page.click("Ueber uns")
      await page.waitForLines(["About", "Path /about", "Mask /de/ueber-uns"])
      expect(await page.path()).toBe("/de/ueber-uns")
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest(
    "/de/ueber-uns from the address bar hydrates about with the mask and no mismatch",
    target,
    async (page) => {
      await page.goto("/de/ueber-uns")
      await page.waitForLines(["About", "Path /about", "Mask /de/ueber-uns"])
      await Bun.sleep(300)
      expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
      await page.click("Home")
      await page.waitForLines(["Home", "Path /"])
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest(
    "a Link to /tenants/acme/a is written /a, and its click renders the tenant page at /a",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitForLines(["Home"])
      await Bun.sleep(300)
      await page.click("Acme a")
      await page.waitForLines(["Tenant acme a", "Path /tenants/acme/a", "Mask /a"])
      expect(await page.path()).toBe("/a")
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest(
    "an island keeps the shown URLs of its Link and Form once it hydrated, and a Link it renders then has one",
    target,
    async (page) => {
      await page.gotoScriptFree("/note")
      await page.waitFor(
        () => page.evaluate<string | null>(`document.getElementById("live")?.getAttribute("href") ?? null`),
        (href) => href === "/note",
        "the Link the island renders in the browser",
      )
      expect(
        await page.evaluate<string[]>(
          `[document.querySelector("section a").getAttribute("href"), document.querySelector("section form").getAttribute("action")]`,
        ),
      ).toEqual(["/a", "/note"])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a click to /post/x, which input maps under a conditional redirect rule, renders in place; the address bar keeps /post/x",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitForLines(["Home"])
      await Bun.sleep(300)
      await page.click("Post x")
      await page.waitForLines(["Craft x", "Path /craft/post/x", "Mask /post/x"])
      expect(await page.path()).toBe("/post/x")
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest(
    "a redirect rule whose host condition does not hold navigates in place; one whose condition holds loads the document",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitForLines(["Home"])
      await Bun.sleep(300)
      await page.click("Craft y")
      await page.waitForLines(["Craft y", "Path /craft/post/y", "Mask none"])
      expect(page.documents).toHaveLength(1)
      await page.click("Home")
      await page.waitForLines(["Home"])
      await page.click("Gone")
      await page.waitForLines(["About", "Path /about"])
      expect(await page.path()).toBe("/about")
      expect(page.documents.map((url) => new URL(url).pathname)).toContain("/craft/post/gone")
    },
  )

  browserTest(
    "an input that throws cancels the navigation: the page and the address bar stay",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitForLines(["Home"])
      await Bun.sleep(300)
      await page.click("Boom")
      await Bun.sleep(500)
      expect(await page.path()).toBe("/")
      await page.waitForLines(["Home", "Path /"])
      expect(page.documents).toHaveLength(1)
    },
  )
})
