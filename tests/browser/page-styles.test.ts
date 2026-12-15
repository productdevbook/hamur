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

      if (library === "react")
        browserTest(
          "a component a glob import picks up brings its stylesheet",
          target,
          async (page) => {
            const root = server!.root
            const card = (name: string) =>
              `import "./${name}.css"\n\nexport default function ${name}() {\n  return <p id="${name}">${name}</p>\n}\n`
            await Bun.write(`${root}/app/components/cards/Old.css`, "#Old {\n  padding-left: 3px;\n}\n")
            await Bun.write(`${root}/app/components/cards/Old.tsx`, card("Old"))
            await Bun.write(
              `${root}/app/pages/cards.tsx`,
              `import type { ComponentType } from "react"

export const meta = { hydrate: "islands" }

const cards = import.meta.glob<{ default: ComponentType }>("../components/cards/*.tsx", { eager: true })

export default function Cards() {
  return Object.entries(cards).map(([name, { default: Card }]) => <Card key={name} />)
}
`,
            )
            const padding = (name: string, value: string) =>
              page.waitFor(
                () => page.evaluate<string>(`getComputedStyle(document.getElementById("${name}")).paddingLeft`),
                (found) => found === value,
                `the padding of ${name}`,
                EDIT_MS,
              )
            await page.waitFor(
              async () => (await fetch(`${server!.origin}/cards`, { headers: { accept: "text/html" } })).status,
              (status) => status === 200,
              "the new page to be served",
              EDIT_MS,
            )
            await page.gotoScriptFree("/cards")
            await padding("Old", "3px")
            await Bun.write(`${root}/app/components/cards/New.css`, "#New {\n  padding-left: 9px;\n}\n")
            await Bun.write(`${root}/app/components/cards/New.tsx`, card("New"))
            await padding("New", "9px")
          },
          90_000,
        )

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
