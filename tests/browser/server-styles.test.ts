import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, devFixture, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

/** The padding and letter spacing the stylesheet and the CSS module of each fixture element give; `null` before the element is there. */
const READ_STYLES = `(() => {
  const read = (id) => {
    const element = document.getElementById(id);
    if (!element) return null;
    const style = getComputedStyle(element);
    return style.paddingTop + " " + style.letterSpacing;
  };
  return { note: read("note"), cart: read("cart") };
})()`

const styled = (page: Page, expected: { note: string | null; cart: string | null }) =>
  page.waitFor(
    async () => JSON.stringify(await page.evaluate(READ_STYLES)),
    (found) => found === JSON.stringify(expected),
    `the styles ${JSON.stringify(expected)}`,
  )

for (const mode of ["build", "dev"] as const) {
  browserDescribe(`server styles · react · ${mode}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const start = mode === "build" ? previewFixture : devFixture
    beforeAll(async () => void (server = await start("server-styles-react", `server-styles-${mode}`)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `server-styles-react-${mode}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest("a server-only component and a swapped server island have their styles", target, async (page) => {
      await page.goto("/")
      await styled(page, { note: "11px 3px", cart: "13px 4px" })
      expect(page.problems()).toEqual([])
    })

    browserTest("a client navigation to a page that renders the component brings its styles", target, async (page) => {
      await page.goto("/plain")
      const documents = page.documents.length
      await page.click("Other")
      await styled(page, { note: "11px 3px", cart: null })
      expect(page.documents.length).toBe(documents)
      expect(page.problems()).toEqual([])
    })
  })
}
