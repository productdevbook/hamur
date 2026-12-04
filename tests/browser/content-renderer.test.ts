import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile } from "./runner.ts"

/** The rendered document's elements and text, whitespace collapsed; comments and hydration keys are not text. */
const DOCUMENT = `(() => {
    const wrapper = document.getElementById("intro")?.parentElement;
    return wrapper && [...wrapper.querySelectorAll("*")].map((node) => node.tagName.toLowerCase() + ":" + [...node.childNodes].filter((child) => child.nodeType === 3).map((child) => child.textContent.replace(/\\s+/g, " ")).join("")).join("|");
  })()`

browserDescribe("ContentRenderer", () => {
  eachPreview((library, target) => {
    if (!pageFile(library, "content-renderer")) return
    browserTest(
      "/content-renderer hydrates the server's document with no mismatch, and its internal link navigates on the client",
      target,
      async (page) => {
        const html = await (await fetch(new URL("/content-renderer", page.origin))).text()
        expect(html).toContain("Content about")
        await page.goto("/content-renderer")
        await page.waitForPage("Content renderer", "/content-renderer")
        const hydrated = await page.evaluate<string | null>(DOCUMENT)
        expect(hydrated).toContain("h2:Intro")
        expect(hydrated).toContain("a:Content about")
        expect(hydrated).toContain("code:let a = 1;")
        await page.click("Content about")
        await page.waitForPage("About", "/about")
        expect(page.documents).toHaveLength(1)
        expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
