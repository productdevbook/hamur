import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile, type ConsoleEntry } from "./runner.ts"

const LINE = "Err: 404 k45 nope | gone | true"
const k45Answer = (entry: ConsoleEntry) => entry.url?.endsWith("/api/k45") === true

browserDescribe("a local fetch error on the server, while hydrating and after a navigation", () => {
  eachPreview((library, target) => {
    if (!pageFile(library, "async-404")) return
    browserTest(
      "K45 · /async-404 shows the same HamurError line in the server HTML, after hydration and after a client navigation",
      target,
      async (page) => {
        const html = await (await fetch(new URL("/async-404", page.origin))).text()
        expect(html).toContain(LINE)
        await page.goto("/async-404")
        await page.waitForText(LINE)
        await Bun.sleep(300)
        expect(await page.text()).toContain(LINE)
        await page.goto("/about")
        await page.evaluate(`(() => {
        const link = Object.assign(document.createElement("a"), { href: "/async-404", textContent: "K45" });
        document.body.append(link);
        link.click();
      })()`)
        await page.waitForPage("Async 404", "/async-404")
        await page.waitForText(LINE)
        expect(page.documents).toHaveLength(2)
        expect(page.problems(k45Answer)).toEqual([])
      },
    )
  })
})
