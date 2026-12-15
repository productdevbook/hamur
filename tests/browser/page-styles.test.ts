import { afterAll, beforeAll, expect } from "bun:test"
import { READ_STYLES, stylesOf } from "./page-styles.ts"
import {
  browserDescribe,
  browserTest,
  devFixture,
  editFileAtomically,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const EDIT_MS = 15_000

/** Waits until the page has the styles of `title`'s fixture page. */
const styled = (page: Page, library: string, title: string, card?: string, timeout?: number) => {
  const expected = JSON.stringify(stylesOf(library, title, card))
  return page.waitFor(
    async () => JSON.stringify(await page.evaluate(READ_STYLES)),
    (found) => found === expected,
    `the styles of ${title} (${expected})`,
    timeout,
  )
}

/** Clicks the island's button until its count leaves 0, which only a hydrated island does. */
const counted = (page: Page) =>
  page.waitFor(
    () =>
      page.evaluate<string>(
        `(() => { const button = document.getElementById("counter"); button.click(); return button.textContent; })()`,
      ),
    (text) => text !== "Count 0",
    "the island to count",
  )

for (const library of ["react", "vue", "svelte"]) {
  for (const mode of ["build", "dev"] as const) {
    browserDescribe(`page styles · ${library} · ${mode}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const start = mode === "build" ? previewFixture : devFixture
      beforeAll(
        async () => void (server = await start(`page-styles-${library}`, `page-styles-${mode}`)),
        SERVER_TIMEOUT,
      )
      afterAll(() => server?.stop())
      const target = {
        label: `page-styles-${library}-${mode}`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "an island page has its components' styles, before and after its island runs",
        target,
        async (page) => {
          await page.gotoScriptFree("/")
          await styled(page, library, "Home")
          await counted(page)
          await styled(page, library, "Home")
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("a server-only page has its components' styles", target, async (page) => {
        await page.goto("/terms")
        await styled(page, library, "Terms")
        expect(page.problems()).toEqual([])
      })

      for (const from of ["/plain", "/full"])
        browserTest(`a client navigation from ${from} to a server-only page brings them`, target, async (page) => {
          await page.goto(from)
          const documents = page.documents.length
          await page.click("Terms")
          await styled(page, library, "Terms")
          expect(page.documents.length).toBe(documents)
          expect(page.problems()).toEqual([])
        })

      if (mode === "build") return

      browserTest(
        "an edit of a component's stylesheet and a new stylesheet import show on both pages",
        target,
        async (page) => {
          const root = server!.root
          const badge = `app/components/Badge.${library === "react" ? "tsx" : library}`
          await page.gotoScriptFree("/")
          await styled(page, library, "Home")
          await editFileAtomically(root, "app/components/card.css", (text) => text.replace("11px", "23px"))
          await styled(page, library, "Home", "23px", EDIT_MS)

          await Bun.write(`${root}/app/components/extra.css`, "[data-badge] {\n  padding-left: 7px;\n}\n")
          await editFileAtomically(root, badge, (text) =>
            text.replace('import styles from "./badge.module.css"', (line) => `${line}\nimport "./extra.css"`),
          )
          const extra = () =>
            page.waitFor(
              () =>
                page.evaluate<string>(
                  `getComputedStyle(document.querySelector("#page-card [data-badge]")).paddingLeft`,
                ),
              (value) => value === "7px",
              "the new stylesheet's padding",
              EDIT_MS,
            )
          await extra()
          await page.goto("/terms")
          await extra()
          await styled(page, library, "Terms", "23px")
        },
        90_000,
      )
    })
  }
}
