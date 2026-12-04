import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const CODES = ["en", "fr", "ar"] as const
const MARKS = { en: "ENMARK", fr: "FRMARK", ar: "ARMARK" } as const

async function files(dir: string, extension: string): Promise<{ name: string; text: string }[]> {
  const names = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith(extension))
  return Promise.all(names.map(async (name) => ({ name, text: await readFile(join(dir, name), "utf8") })))
}

let fixture: Fixture
beforeAll(async () => {
  fixture = await buildFixture("i18n-messages")
})
afterAll(() => fixture.close())

describe("client chunks", () => {
  test("one JS file per locale holds that locale's marker text and no other's", async () => {
    const js = await files(join(fixture.root, ".output/public"), ".js")
    for (const code of CODES) {
      const holding = js.filter((file) => file.text.includes(MARKS[code]))
      expect(holding.map((file) => file.name)).toHaveLength(1)
      for (const other of CODES) if (other !== code) expect(holding[0]!.text).not.toContain(MARKS[other])
      expect(holding[0]!.text).not.toMatch(/\bimport\b/)
    }
  })

  test("the entry chunk holds no message text", async () => {
    const js = await files(join(fixture.root, ".output/public"), ".js")
    const manifest = JSON.parse(await readFile(join(fixture.root, ".output/server/manifest.json"), "utf8")) as {
      entry: string
    }
    const entry = js.find((file) => file.name.endsWith(manifest.entry.split("/").at(-1)!))!
    for (const code of CODES) expect(entry.text).not.toContain(MARKS[code])
  })

  test("the server bundle holds all three", async () => {
    const js = await files(join(fixture.root, ".output/server"), ".mjs")
    const all = js.map((file) => file.text).join("\n")
    for (const code of CODES) expect(all).toContain(MARKS[code])
  })
})

describe("SSR", () => {
  const chunkFiles = async () => {
    const js = await files(join(fixture.root, ".output/public"), ".js")
    return Object.fromEntries(
      CODES.map((code) => [
        code,
        js
          .find((file) => file.text.includes(MARKS[code]))!
          .name.split("/")
          .pop()!,
      ]),
    )
  }
  const preloads = (html: string) =>
    [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((match) => match[1]!)

  test("/fr links the fr chunk only and renders its messages", async () => {
    const html = await fixture.html("/fr")
    const names = await chunkFiles()
    const links = preloads(html)
    expect(links.some((href) => href.endsWith(names.fr))).toBe(true)
    expect(links.some((href) => href.endsWith(names.en) || href.endsWith(names.ar))).toBe(false)
    expect(html).toContain("FRMARK-title")
    expect(html).toContain("2 FRMARK-items")
    expect(html).toContain("FRMARK-bonjour Ada")
    expect(html).toContain("FRLAYER-note")
    expect(html).not.toContain("FRLAYER-shadowed")
  })

  test("the payload script carries no message text", async () => {
    for (const path of ["/", "/fr", "/ar"]) {
      const html = await fixture.html(path)
      const payload = html.match(/<script[^>]*id="__hamur_payload"[^>]*>([\s\S]*?)<\/script>/)?.[1]
      expect(payload).toBeDefined()
      for (const code of CODES) expect(payload).not.toContain(MARKS[code])
    }
  })

  test("/ and /ar render their own locale", async () => {
    expect(await fixture.html("/")).toContain("ENMARK-title")
    const ar = await fixture.html("/ar")
    expect(ar).toContain("ARMARK-title")
    expect(ar).toContain("ARMARK-two")
  })
})

describe("fallback default", () => {
  test("a key missing from fr.json renders the en text in /fr, and the fr chunk carries it", async () => {
    expect(await fixture.html("/fr")).toContain("FALLBACKMARK-Ada")
    const js = await files(join(fixture.root, ".output/public"), ".js")
    const fr = js.find((file) => file.text.includes(MARKS.fr))!
    expect(fr.text).toContain("FALLBACKMARK-")
    expect(fr.text).not.toContain(MARKS.en)
  })
})

describe("fallback false", () => {
  let strict: Fixture
  beforeAll(async () => {
    strict = await buildFixture("i18n-messages", { config: { i18n: { fallback: false } } as never })
  })
  afterAll(() => strict.close())

  test("nothing is filled: /fr shows the key and the fr chunk lacks the text", async () => {
    const html = await strict.html("/fr")
    expect(html).toContain("home.only")
    expect(html).not.toContain("FALLBACKMARK")
    const js = await files(join(strict.root, ".output/public"), ".js")
    const fr = js.find((file) => file.text.includes(MARKS.fr))!
    expect(fr.text).not.toContain("FALLBACKMARK")
  })
})
