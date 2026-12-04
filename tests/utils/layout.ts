import { afterAll, beforeAll, expect, test } from "bun:test"
import { parse } from "../../packages/hamur/src/shared/serialize.ts"
import { buildFixture, type Fixture } from "./app.ts"

const text = (html: string) =>
  html
    .slice(html.indexOf("<body"))
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()

const payloadOf = (html: string) =>
  parse(html.match(/<script[^>]*id="__hamur_payload"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "{}") as Record<
    string,
    unknown
  >

/** The six `layout-<library>` fixtures; the browser half is `tests/browser/layout.test.ts`. */
export function layoutTests(name: string): void {
  let fixture: Fixture

  beforeAll(async () => {
    fixture = await buildFixture(name)
  }, 120_000)
  afterAll(() => fixture?.close())

  test(`${name}: a page without a call renders in the default layout, and useLayout() names it`, async () => {
    const html = await fixture.html("/")
    const shown = text(html)
    expect(shown).toContain("Default layout")
    expect(shown).toContain("Home page Layout default")
    expect(shown).not.toContain("Guest layout")
    expect(payloadOf(html).layout).toBeUndefined()
  })

  test(`${name}: setPageLayout in route middleware renders the guest layout on the server with its props`, async () => {
    const html = await fixture.html("/guest")
    const shown = text(html)
    expect(shown).toContain("Guest layout Collapsed true")
    expect(shown).toContain("Guest page Layout guest")
    expect(shown).not.toContain("Default layout")
    expect(payloadOf(html).layout).toEqual({ name: "guest", props: { collapsed: true } })
  })
}
