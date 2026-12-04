import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const MAP = "HAMUR_MAP_MARKER_924"

for (const library of ["react", "preact", "vue", "svelte", "solid"])
  browserDescribe(`client-only components · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`client-components-${library}`, `client-components-${library}`)
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `client-components-${library}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }
    const mismatches = (console: Array<{ text: string }>) => console.filter((entry) => /mismatch/i.test(entry.text))

    browserTest("a client-only component renders after hydration, without a mismatch", target, async (page) => {
      await page.goto("/")
      await page.waitForLines(["Home", MAP])
      expect(mismatches(page.console)).toEqual([])
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "ClientOnly keeps its fallback until the client-only component below it rendered",
      target,
      async (page) => {
        await page.goto("/boxed")
        await page.waitForLines(["Boxed", MAP], ["map-fallback"])
        expect(mismatches(page.console)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    if (library === "react")
      browserTest("a ref on a client-only component reaches the inner element", target, async (page) => {
        await page.goto("/refs")
        await page.waitFor(
          () => page.evaluate<string | null>(`document.getElementById("map")?.dataset.refd ?? null`),
          (value) => value === "yes",
          "the ref callback to run",
        )
        expect(page.problems()).toEqual([])
      })

    if (library === "vue")
      browserTest(
        "a ref on a client-only component reaches the inner instance through expose",
        target,
        async (page) => {
          await page.goto("/refs")
          await page.waitForLines(["Refs", MAP, "Greet"])
          await page.evaluate(`document.getElementById("greet").click()`)
          await page.waitFor(
            () => page.evaluate<string | null>(`document.getElementById("map")?.dataset.greeted ?? null`),
            (value) => value === "yes",
            "the exposed method to run",
          )
          expect(page.problems()).toEqual([])
        },
      )
  })
