import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, type Page } from "./runner.ts"

const matchedText = (page: Page) => page.evaluate<string>(`document.querySelector("pre").textContent`)

const clientNavigate = (page: Page, path: string) =>
  page.evaluate(
    `(() => { const link = document.createElement("a"); link.href = ${JSON.stringify(path)}; document.body.append(link); link.click(); link.remove(); })()`,
  )

browserDescribe("route.matched and a string meta.middleware", () => {
  eachPreview((_library, target) => {
    browserTest(
      "K50 · route.matched reads the same after hydration as in the server HTML, with no server path",
      target,
      async (page) => {
        const cases = [
          { path: "/app-info", matched: [{ name: "app-info", path: "/app-info", meta: {} }] },
          {
            path: "/nested/child",
            matched: [
              { name: "nested", path: "/nested", meta: {} },
              { name: "nested-child", path: "/nested/child", meta: {} },
            ],
          },
        ]
        for (const { path, matched } of cases) {
          await page.goto(path)
          await Bun.sleep(300)
          expect((await page.text()).split("\n")).toContain(
            `Matched: ${matched.map((match) => `${match.name}:${match.path}`).join(",")}`,
          )
          expect(JSON.parse(await matchedText(page))).toEqual(matched)
          expect(await page.evaluate(`/\\/home|app\\/pages|"loader"/.test(document.documentElement.outerHTML)`)).toBe(
            false,
          )
        }
        expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      'K50 · meta.middleware "auth" runs auth on a direct load and after a client navigation',
      target,
      async (page) => {
        await page.goto("/guarded")
        await page.waitForPage("Login", "/login")
        await page.goto("/")
        const documents = page.documents.length
        await clientNavigate(page, "/guarded")
        await page.waitForPage("Login", "/login")
        expect(page.documents).toHaveLength(documents)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
