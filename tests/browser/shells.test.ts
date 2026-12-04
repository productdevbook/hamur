import { afterAll, beforeAll, expect } from "bun:test"
import { functionInputHash } from "../../packages/hamur/src/shared/function-hash.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const GREET = new Bun.CryptoHasher("sha256").update("#server#greet").digest("hex").slice(0, 16)

browserDescribe("partial-prerender shells on static", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("shells-static", "shells-static")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "shells-static", origin: () => server!.origin, output: () => server?.output() ?? "" }

  const text = (page: Page, id: string) =>
    page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)
  const handlerCalls = (page: Page) =>
    page.requests.map((url) => new URL(url).pathname).filter((path) => path.startsWith("/_hamur/fn/"))

  browserTest(
    "the static output's HTML holds the shell, and the client fills the hole through its handler",
    target,
    async (page) => {
      const html = await (await fetch(new URL("/product", server!.origin), { headers: { accept: "text/html" } })).text()
      expect(html).toContain('<p id="greeting-fallback">Loading the greeting</p>')
      expect(html).not.toContain("Hello")
      await page.goto("/product")
      await page.waitFor(
        () => text(page, "greeting"),
        (value) => value === "Hello guest",
        '#greeting to read "Hello guest"',
      )
      expect(await text(page, "greeting-fallback")).toBeNull()
      expect(await text(page, "__hamur")).toContain("Lamp")
      expect(handlerCalls(page)).toEqual([`/_hamur/fn/${GREET}/${functionInputHash("guest")}.json`])
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a link to a static shell loads its document, which fills the hole", target, async (page) => {
    await page.goto("/")
    await page.evaluate(`document.querySelector('a[href="/product"]').click()`)
    await page.waitFor(
      () => text(page, "greeting"),
      (value) => value === "Hello guest",
      '#greeting to read "Hello guest"',
    )
    expect(page.documents.map((url) => new URL(url).pathname)).toEqual(["/", "/product"])
    expect(page.problems((entry) => /_payload\.json/.test(entry.url ?? entry.text))).toEqual([])
  })
})
