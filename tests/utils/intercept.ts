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

/** The six `groups-<library>` fixtures; the browser half is `tests/browser/intercept.test.ts`. */
export function interceptTests(name: string): void {
  let fixture: Fixture

  beforeAll(async () => {
    fixture = await buildFixture(name)
  }, 120_000)
  afterAll(() => fixture?.close())

  test(`${name}: a load of /feed renders the list with the slot's default page and no modal`, async () => {
    const html = await fixture.html("/feed")
    const shown = text(html)
    expect(html).toContain('id="feed"')
    expect(html).toContain('id="modal-closed"')
    expect(html).not.toContain('id="photo-modal"')
    expect(shown).toContain("Feed path /feed")
  })

  test(`${name}: a load of /photo/1 renders the full page without the list or the modal`, async () => {
    const html = await fixture.html("/photo/1")
    expect(text(html)).toContain("Photo 1")
    expect(html).not.toContain('id="feed"')
    expect(html).not.toContain('id="photo-modal"')
  })

  test(`${name}: Link mask writes the mask path as data-hamur-mask on the anchor`, async () => {
    const html = await fixture.html("/feed")
    const anchor = html.match(/<a\b[^>]*href="\/photo\/2"[^>]*>/)?.[0] ?? ""
    expect(anchor).toContain('data-hamur-mask="/photo/9"')
  })
}
