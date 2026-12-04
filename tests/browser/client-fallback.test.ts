import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile } from "./runner.ts"

browserDescribe("client fallback", () => {
  eachPreview((library, target) => {
    if (library === "html" || !pageFile(library, "client-fallback")) return
    browserTest(
      "/client-fallback shows the fallback in the server HTML, then renders the children fresh after hydration with no error page",
      target,
      async (page) => {
        await page.goto("/client-fallback")
        await page.waitForLines(["Client fallback", "client-content"], ["ssr-fallback", "SSR_ONLY_C611"])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
