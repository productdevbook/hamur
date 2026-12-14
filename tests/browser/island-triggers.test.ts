import { afterAll, beforeAll, describe, expect } from "bun:test"
import {
  browserDescribe,
  browserTest,
  devFixture,
  editFile,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const FIXTURE = "islands-html-triggers"

/** Clicks the island's button until its count leaves 0, which only a hydrated island does. */
const waitHydrated = (page: Page, label: string) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById("tally"); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (text) => text !== null && text.startsWith(`${label} `) && !text.endsWith(" 0"),
    `the ${label} island to hydrate`,
  )

const attached = (page: Page, id: string) =>
  page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)

const hostDisplay = (page: Page) =>
  page.evaluate<string>(`getComputedStyle(document.querySelector("hamur-island")).display`)

for (const mode of ["preview", "dev"] as const)
  browserDescribe(`html islands of a react app · ${mode}`, () => {
    describe(FIXTURE, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      beforeAll(async () => {
        server = await (mode === "preview" ? previewFixture(FIXTURE, FIXTURE) : devFixture(FIXTURE, FIXTURE))
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `${FIXTURE}-${mode}`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      browserTest("an island of each trigger hydrates, and the island element has no box", target, async (page) => {
        await page.viewport(800, 600)
        for (const label of ["load", "idle", "visible", "media", "time", "only"]) {
          await page.gotoScriptFree(`/${label}`)
          await waitHydrated(page, label)
          expect(await hostDisplay(page)).toBe("contents")
        }
        await page.gotoScriptFree("/interaction")
        await page.click("interaction 0")
        await waitHydrated(page, "interaction")
        expect(page.problems()).toEqual([])
      })

      browserTest(
        "a visible island that renders nothing starts once its place in the page scrolls into view",
        target,
        async (page) => {
          await page.viewport(800, 600)
          await page.gotoScriptFree("/empty")
          await page.waitFor(
            () => attached(page, "near"),
            (text) => text === "attached",
            "the island beside #near to start",
          )
          await Bun.sleep(500)
          expect(await attached(page, "far")).toBe("waiting")
          await page.evaluate(`document.getElementById("far").scrollIntoView({ block: "center" })`)
          await page.waitFor(
            () => attached(page, "far"),
            (text) => text === "attached",
            "the island beside #far to start",
          )
          expect(page.problems()).toEqual([])
        },
      )

      if (mode === "dev")
        browserTest(
          "an edit of an island file mounts its islands again without a document request",
          target,
          async (page) => {
            await page.gotoScriptFree("/load")
            await waitHydrated(page, "load")
            await page.evaluate("window.__hamurMarker = 1")
            await editFile(server!.root, "app/islands/html/Tally.ts", (source) =>
              source.replace("`${label} ${++count}`", "`${label} edited ${++count}`"),
            )
            await page.waitFor(
              () =>
                page.evaluate<string | null>(
                  `(() => { const button = document.getElementById("tally"); button?.click(); return button?.textContent ?? null; })()`,
                ),
              (text) => text !== null && text.startsWith("load edited "),
              "the edited island",
            )
            expect(await page.evaluate("window.__hamurMarker")).toBe(1)
            expect(page.documents).toHaveLength(1)
            expect(page.problems()).toEqual([])
          },
        )
    })
  })
