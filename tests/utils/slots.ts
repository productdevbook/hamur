import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "./app.ts"

const text = (html: string) =>
  html
    .slice(html.indexOf("<body"))
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()

/** The six `groups-<library>` fixtures; the browser half is `tests/browser/slots.test.ts`. */
export function slotsTests(name: string): void {
  let fixture: Fixture

  beforeAll(async () => {
    fixture = await buildFixture(name)
  }, 120_000)
  afterAll(() => fixture?.close())

  test(`${name}: /dash renders the owner, no main child and the slot's index page`, async () => {
    const shown = text(await fixture.html("/dash"))
    expect(shown).toContain("Dash")
    expect(shown).toContain("Team index")
    expect(shown).not.toContain("Main")
    expect(shown).not.toContain("Team default")
  })

  test(`${name}: /dash/a renders the main page and @team side by side, and useData(reads) in the slot reads the slot's data`, async () => {
    const shown = text(await fixture.html("/dash/a"))
    expect(shown).toContain("Main A")
    expect(shown).toContain("Team A slot a data")
    expect(shown.indexOf("Main A")).toBeLessThan(shown.indexOf("Team A"))
    expect(shown).not.toContain("Team index")
  })

  test(`${name}: a URL the slot has no page for renders its default.<ext>, and an unknown Outlet name renders nothing`, async () => {
    const response = await fixture.fetch("/dash/settings", { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    const shown = text(await response.text())
    expect(shown).toContain("Main Settings")
    expect(shown).toContain("Team default")
    expect(shown).not.toContain("Team A")
  })
}
