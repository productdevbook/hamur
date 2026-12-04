import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview } from "./runner.ts"

const absolute = `document.querySelector("time#abs")`

browserDescribe("Time", () => {
  eachPreview((_library, target) => {
    browserTest(
      "/time hydrates the server's text without a warning and keeps the data attributes",
      target,
      async (page) => {
        await page.goto("/time")
        await page.waitForText("Time page")
        await page.waitForText("Mar 15, 2024")
        await page.waitFor(
          () => page.text(),
          (text) => text.split("\n").some((line) => /^\d+ years ago$/.test(line)),
          "a line ending in years ago",
        )

        expect(await page.evaluate<string>(`${absolute}.getAttribute("datetime")`)).toBe("2024-03-15T14:30:00.000Z")
        expect(await page.evaluate<string>(`${absolute}.getAttribute("data-locale")`)).toBe("en")
        expect(await page.evaluate<string>(`${absolute}.getAttribute("data-time-zone")`)).toBe("America/New_York")

        const served = await page.evaluate<string>(
          `fetch(location.href).then((response) => response.text()).then((html) => /<time[^>]*id="abs"[^>]*>([^<]*)<\\/time>/.exec(html)?.[1] ?? "")`,
        )
        expect(await page.evaluate<string>(`${absolute}.textContent`)).toBe(served)
        expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
