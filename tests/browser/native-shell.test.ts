import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, generateFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

/** The API of the app on an origin of its own; `hold` keeps the answers until it is released. */
function startAPI() {
  const asked: string[] = []
  let held: Promise<void> | undefined
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url)
      asked.push(pathname)
      await held
      const id = pathname.split("/").at(-1)
      return Response.json(
        { title: `Post ${id}` },
        { status: id === "gone" ? 404 : 200, headers: { "access-control-allow-origin": "*" } },
      )
    },
  })
  return {
    origin: `http://localhost:${server.port}`,
    asked,
    hold() {
      const { promise, resolve } = Promise.withResolvers<void>()
      held = promise
      return () => {
        held = undefined
        resolve()
      }
    },
    stop: () => server.stop(true),
  }
}

browserDescribe("a page of a native shell on an API of another origin", () => {
  let api: ReturnType<typeof startAPI>
  let site: Awaited<ReturnType<typeof generateFixture>> | undefined
  beforeAll(async () => {
    api = startAPI()
    // From file:// the folder of index.html is the only place its scripts are found under, so it is the base.
    site = await generateFixture("native-shell-html", "native-shell", (root) =>
      editFile(root, "hamur.config.ts", (source) =>
        source
          .replace("app: {", `app: { baseURL: ${JSON.stringify(`${join(root, ".output/public")}/`)},`)
          .replace("https://api.example.com", api.origin),
      ),
    )
  }, SERVER_TIMEOUT)
  afterAll(() => api?.stop())
  const target = { label: "native-shell-html", origin: () => site!.origin, output: () => site?.output() ?? "" }
  const shows = (page: Page, heading: string) =>
    page.waitFor(
      () => page.heading(),
      (value) => value === heading,
      `the page "${heading}"`,
    )
  const asks = (page: Page, count: number) =>
    page.waitFor(
      async () => api.asked.length,
      (length) => length === count,
      `${count} requests to the API`,
    )

  browserTest(
    "shows once its data is there, takes what a hover sent, and comes back with no request",
    target,
    async (page) => {
      api.asked.length = 0
      await page.goto("index.html")
      await shows(page, "Home")
      await page.evaluate("window.__sameDocument = true")
      const release = api.hold()
      await page.click("First")
      await asks(page, 1)
      expect(await page.heading()).toBe("Home")
      release()
      await shows(page, "Post 1")

      await page.evaluate(
        `document.querySelector('a[href="#/posts/2"]').dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))`,
      )
      await asks(page, 2)
      expect(await page.heading()).toBe("Post 1")
      await page.click("Second")
      await shows(page, "Post 2")
      await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 })
      await page.back()
      await shows(page, "Post 1")
      expect(api.asked).toEqual(["/posts/1", "/posts/2"])
      expect(await page.evaluate<boolean>("window.__sameDocument === true")).toBe(true)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("an answer of the API that is an error shows the error page with its status", target, async (page) => {
    await page.goto("index.html#/posts/1")
    await shows(page, "Post 1")
    await page.click("Gone")
    await shows(page, "Error 404")
  })
})
