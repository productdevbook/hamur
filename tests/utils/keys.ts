import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "./app.ts"

/** The text `/keyless` shows for each call without a key: the code and text of the error it threw, the same on both sides. */
export const KEYLESS_MESSAGES: Record<string, string> = {
  state: 'HAMUR_E3070 useState() needs a key: useState("name", init) or useState(defineState("name", init))',
  data: 'HAMUR_E3066 useAsyncData() needs a key when its first argument is not a handler: useAsyncData("name", fn)',
  lazy: 'HAMUR_E3066 useLazyAsyncData() needs a key when its first argument is not a handler: useLazyAsyncData("name", fn)',
}

const TEXT = /\.(?:[cm]?js|html|json|map|css)$/

const decoded = (html: string) =>
  html
    .replace(/<!--.*?-->/g, "")
    .replace(/&quot;|&#34;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&amp;/g, "&")

const shown = (html: string, id: string, value: string) =>
  expect(decoded(html)).toMatch(new RegExp(`id="${id}"[^>]*>${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<`))

/**
 * `/` renders each `useState("key", init)` with its value, `/keyless` renders the error of each call without a key,
 * and no file of the build output holds the brand of the build keys that were removed.
 */
export function keyTests(name: string, text: Record<string, string>): { html(): string } {
  let fixture: Fixture
  let html = ""

  beforeAll(async () => {
    fixture = await buildFixture(name)
    html = await fixture.html("/")
  }, 120_000)
  afterAll(() => fixture?.close())

  test(`${name}: the server renders each keyed useState with its value`, () => {
    for (const [id, value] of Object.entries(text)) shown(html, id, value)
  })

  test(`${name}: useState, useAsyncData and useLazyAsyncData without a key throw their message in the render`, async () => {
    const page = await fixture.html("/keyless")
    for (const [id, message] of Object.entries(KEYLESS_MESSAGES)) shown(page, id, message)
  })

  test(`${name}: no build output holds hamur.key`, async () => {
    const dir = join(fixture.root, ".output")
    const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter(
      (entry) => entry.isFile() && TEXT.test(entry.name),
    )
    expect(files.length).toBeGreaterThan(0)
    const holding: string[] = []
    for (const entry of files) {
      const path = join(entry.parentPath, entry.name)
      if ((await Bun.file(path).text()).includes("hamur.key")) holding.push(path)
    }
    expect(holding).toEqual([])
  })

  return { html: () => html }
}
