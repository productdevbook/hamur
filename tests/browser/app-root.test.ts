import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, STATEFUL } from "./runner.ts"

browserDescribe("app root", () => {
  eachPreview((library, target) => {
    const stateful = STATEFUL.includes(library)
    const count = stateful ? 3 : 0

    browserTest(
      "K20 · the app root keeps its state from / to /bare and back, the title follows the page",
      target,
      async (page) => {
        await page.goto("/")
        expect((await page.text()).split("\n")).toEqual(
          expect.arrayContaining(["App root", "Root count: 0", "Conformance", "Home"]),
        )
        expect(page.problems()).toEqual([])

        if (stateful) {
          for (let n = 0; n < 3; n++) {
            await page.click(`Root count: ${n}`)
            await page.waitForText(`Root count: ${n + 1}`)
          }
        } else {
          await page.click("Root count: 0")
          await page.settle()
          expect((await page.text()).split("\n")).toContain("Root count: 0")
        }

        await page.click("Root bare")
        await page.waitForPage("Bare", "/bare")
        await page.waitForLines(["App root", "Root route: bare", `Root count: ${count}`], ["Conformance"])
        await page.waitForServerTitle("/bare")

        await page.click("Root home")
        await page.waitForPage("Home", "/")
        await page.waitForLines(["App root", "Conformance", "Root route: index", `Root count: ${count}`])
        await page.waitForServerTitle("/")

        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K20 · /missing from the address bar shows the error page without the app root",
      target,
      async (page) => {
        await page.goto("/missing")
        const lines = (await page.text()).split("\n")
        expect(lines).toContain("Conformance error page")
        expect(lines).toContain("404 Not Found")
        expect(lines).not.toContain("App root")
        expect(
          page.problems(
            (entry) =>
              entry.text.startsWith("Failed to load resource") &&
              entry.url === new URL("/missing", target.origin()).href,
          ),
        ).toEqual([])
      },
    )
  })
})
