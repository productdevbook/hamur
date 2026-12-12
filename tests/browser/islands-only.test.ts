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

for (const [framework, library] of [
  ["vue", "svelte"],
  ["svelte", "vue"],
  ["angular", "vue"],
] as const)
  browserDescribe(`a ${framework} app's islands whose server bundle holds their reference only`, () => {
    const name = `islands-only-${framework}`
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(name, name)
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: name, origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest(`an on="only" ${library} island and an own island mount over their fallbacks`, target, async (page) => {
      await page.gotoScriptFree("/only")
      await counts(page, `only-${library}`, `Only ${library} 1`)
      expect(await page.evaluate<boolean>(`document.getElementById("only-${library}-fallback") === null`)).toBe(true)
      await page.gotoScriptFree("/own")
      await counts(page, `own-${framework}`, `Own ${framework} 1`)
      expect(await page.evaluate<boolean>(`document.getElementById("own-fallback") === null`)).toBe(true)
      if (framework === "angular") {
        await page.gotoScriptFree("/url")
        await counts(page, `url-${library}`, `Url ${library} 1`)
        expect(await page.evaluate<boolean>(`document.getElementById("url-${library}-fallback") === null`)).toBe(true)
      }
      expect(page.problems()).toEqual([])
    })

    browserTest(`the ${library} islands the build kept render as before`, target, async (page) => {
      await page.gotoScriptFree("/kept")
      const islands: Array<[string, number]> =
        framework === "angular"
          ? [
              ["elsewhere", 1],
              ["dynamic", 3],
            ]
          : [
              ["elsewhere", 1],
              ["spread", 2],
              ["dynamic", 3],
            ]
      for (const [island, start] of islands) {
        const label = `${island[0]!.toUpperCase()}${island.slice(1)}`
        await counts(page, `${island}-${library}`, `${label} ${library} ${start}`)
      }
      expect(page.problems()).toEqual([])
    })
  })
