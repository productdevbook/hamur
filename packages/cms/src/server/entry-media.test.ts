import { expect, test } from "bun:test"
import type { MdNode } from "hamur/markdown"
import { MarkdownRenderer } from "../../../adapter-html/src/markdown.ts"
import type { CmsMedia } from "../types.ts"
import { withMedia, type EntryMedia } from "./entry-media.ts"
import { mediaIdOf } from "./media-url.ts"

const CAT = "0b6f2f5e-31a0-4d52-9d5b-1c1e6c1a0001"
const CLIP = "0b6f2f5e-31a0-4d52-9d5b-1c1e6c1a0002"
const GONE = "0b6f2f5e-31a0-4d52-9d5b-1c1e6c1a0003"
const ROUTE = "/_hamur/cms/media/"
const CAT_URL = `/app${ROUTE}${CAT}.3.png`
const CLIP_URL = `/app${ROUTE}${CLIP}.1.mp4`
const FILES = new Map<string, CmsMedia>([
  [CAT, { url: CAT_URL, alt: "A cat", width: 8, height: 4, type: "image/png", position: "50% 50%" }],
  [CLIP, { url: CLIP_URL, alt: "", type: "video/mp4", position: "50% 50%" }],
])

/** `entries` with their files, and the ids each read asked for. */
async function shown<T extends object>(entries: T[], over: Partial<EntryMedia> = {}): Promise<[T[], string[][]]> {
  const asked: string[][] = []
  const read = async (ids: readonly string[]) => {
    asked.push([...ids])
    return new Map([...FILES].filter(([id]) => ids.includes(id)))
  }
  return [await withMedia(entries, { baseURL: "/app/", read, ...over }), asked]
}
const image = (src: string, props: Record<string, unknown> = {}) => ["img", { src, alt: "", ...props }]
const SHOWN = { src: CAT_URL, alt: "A cat", width: 8, height: 4, loading: "lazy", decoding: "async" }

test("an image that names a file by its reference or the URL of any version has the current URL, size and alt text", async () => {
  for (const src of [`${ROUTE}${CAT}`, `${ROUTE}${CAT}.1.png`, `/app${ROUTE}${CAT}`, `/app${ROUTE}${CAT}.2.raw`]) {
    const body = ["root", {}, ["p", {}, image(src, { title: "t" })]]
    const stored = JSON.stringify(body)
    const [[entry]] = await shown([{ title: "One", body }])
    expect(entry).toEqual({ title: "One", body: ["root", {}, ["p", {}, ["img", { ...SHOWN, title: "t" }]]] })
    expect(JSON.stringify(body)).toBe(stored)
  }
})

test("an alt text written with the image wins, and a file without a size adds none", async () => {
  const [[entry]] = await shown([
    { body: ["root", {}, image(`${ROUTE}${CAT}`, { alt: "Mine" }), image(`${ROUTE}${CLIP}`)] },
  ])
  expect(entry).toEqual({
    body: [
      "root",
      {},
      ["img", { ...SHOWN, alt: "Mine" }],
      ["img", { src: CLIP_URL, alt: "", loading: "lazy", decoding: "async" }],
    ],
  })
})

test("the files of every entry are read once, each one time, and nothing is read for entries that name none", async () => {
  const [, asked] = await shown([
    { body: ["root", {}, image(`${ROUTE}${CAT}`), image(`${ROUTE}${CAT}.1.png`)] },
    { body: ["root", {}, image(`${ROUTE}${CLIP}`)] },
  ])
  expect(asked).toEqual([[CAT, CLIP]])
  const plain = {
    cover: CAT,
    note: `${ROUTE}${CAT}`,
    body: ["root", {}, image("/photo.jpg"), image(`https://evil.test${ROUTE}${CAT}`), image(`${ROUTE}../${CAT}`)],
  }
  const [[same], none] = await shown([plain])
  expect(same).toBe(plain)
  expect(none).toEqual([])
})

test("a prop its block's schema marks holds the file's URL, at any depth, and no other prop changes", async () => {
  const media = { type: "string", "x-hamur-cms": "media" }
  const schemas: Record<string, unknown> = {
    gallery: {
      type: "object",
      properties: {
        cover: media,
        note: { type: "string" },
        slides: { type: "array", items: { $ref: "#/$defs/slide" } },
        either: { anyOf: [{ type: "null" }, media] },
      },
      $defs: { slide: { type: "object", properties: { image: media, next: { $ref: "#/$defs/slide" } } } },
    },
  }
  const props = {
    cover: CAT,
    note: CAT,
    slides: [{ image: `${ROUTE}${CLIP}`, next: { image: GONE } }, { image: "/own.jpg" }],
    either: CAT,
  }
  const [[entry], asked] = await shown([{ body: ["root", {}, ["gallery", props, ["other", { cover: CAT }]]] }], {
    schemaOf: (tag) => schemas[tag],
  })
  const filled = {
    cover: CAT_URL,
    note: CAT,
    slides: [{ image: CLIP_URL, next: { image: `${ROUTE}${GONE}` } }, { image: "/own.jpg" }],
    either: CAT_URL,
  }
  expect(entry).toEqual({ body: ["root", {}, ["gallery", filled, ["other", { cover: CAT }]]] })
  expect(asked.map((ids) => ids.toSorted())).toEqual([[CAT, CLIP, GONE]])
})

test("a prop is found where the schema names it by an anchor, by a place in a list or in a branch", async () => {
  const properties = { cover: { type: "string", "x-hamur-cms": "media" } }
  const body = ["root", {}, ["hero", { cover: CAT }]]
  for (const schema of [
    { $ref: "#props", $defs: { p: { $anchor: "props", properties } } },
    { $ref: "#/$defs/list/oneOf/1", $defs: { list: { oneOf: [{}, { properties }] } } },
    { if: {}, then: { properties } },
    { if: {}, else: { properties } },
  ]) {
    const [[entry]] = await shown([{ body }], { schemaOf: () => schema })
    expect([schema, entry]).toEqual([schema, { body: ["root", {}, ["hero", { cover: CAT_URL }]] }])
  }
})

test("a URL of a file is told below a base path that looks like the library's own", () => {
  const base = `${ROUTE}site/`
  for (const src of [`${ROUTE}${CAT}`, `${ROUTE}site${ROUTE}${CAT}.1.png`]) expect(mediaIdOf(src, base)).toBe(CAT)
})

test("an entry that names no file is walked once", async () => {
  let walks = 0
  const plain = {
    get body() {
      walks++
      return ["root", {}, "text"]
    },
  }
  const media: EntryMedia = { baseURL: "/", read: async () => FILES }
  const known = new WeakSet<object>()
  const named = { body: ["root", {}, image(`${ROUTE}${CAT}`)] }
  for (let n = 0; n < 2; n++) {
    const [first, second] = await withMedia<{ body: unknown }>([plain, named], media, known)
    expect(first).toBe(plain)
    expect(second!.body).toMatchObject(["root", {}, ["img", { src: CAT_URL }]])
  }
  expect(walks).toBe(1)
})

test("a page writes the picture, and nothing for one no visitor may read", async () => {
  const body: unknown = ["root", {}, ["p", {}, image(`${ROUTE}${CAT}`)], ["p", {}, "a", image(`${ROUTE}${GONE}`), "b"]]
  const [[entry]] = await shown([{ body }])
  const html = MarkdownRenderer({ value: entry!.body as MdNode })
  expect(html).toContain(`src="${CAT_URL}"`)
  expect(html).toContain('alt="A cat"')
  expect(html).toContain('width="8"')
  expect(html.match(/<img/g)).toHaveLength(1)
  expect(html).toContain("<p>ab</p>")
  expect(html).not.toContain(GONE)
})
