import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

/** Clicks the button until its text leaves `start`, which only a mounted or hydrated island does. */
const counts = (page: Page, id: string, start: string) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (text) => text !== null && text !== start,
    `${id} to count from ${start}`,
  )

browserDescribe("islands whose server bundle holds their reference only", () => {
  // An island page starts no navigator, so `goto` has no client to settle on; the islands mount on their own.
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-only", "islands-only")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-only", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest('each on="only" island of vue, svelte, solid and html mounts over its fallback', target, async (page) => {
    await page.gotoScriptFree("/only")
    for (const [library, start] of [
      ["vue", "Only vue 1"],
      ["svelte", "Only svelte 2"],
      ["solid", "Only solid 3"],
      ["html", "Only html 4"],
    ] as const) {
      await counts(page, `only-${library}`, start)
      expect(await page.evaluate<boolean>(`document.getElementById("only-${library}-fallback") === null`)).toBe(true)
    }
    expect(page.problems()).toEqual([])
  })

  browserTest("the same libraries' visible islands hydrate their server HTML", target, async (page) => {
    await page.gotoScriptFree("/visible")
    for (const [library, start] of [
      ["vue", "Shown vue 1"],
      ["svelte", "Shown svelte 2"],
      ["solid", "Shown solid 3"],
      ["html", "Shown html 4"],
    ] as const)
      await counts(page, `shown-${library}`, start)
    expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
    expect(page.problems()).toEqual([])
  })

  browserTest('an own island of an island page mounts with on="only"', target, async (page) => {
    await page.gotoScriptFree("/own")
    await counts(page, "own", "Own 1")
    expect(page.problems()).toEqual([])
  })
})
