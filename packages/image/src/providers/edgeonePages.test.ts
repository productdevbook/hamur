import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./edgeonePages.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// EdgeOne Pages imageMogr2 (`thumbnail/WxH`, `thumbnail/!WxHr`, `thumbnail/WxH!`, `gravity`, `crop`, `rotate`, `quality`, `format`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/a.jpg", { width: 300 }, "/a.jpg?imageMogr2/thumbnail/300x"],
  ["/a.jpg", { height: 200 }, "/a.jpg?imageMogr2/thumbnail/x200"],
  [
    "/a.jpg",
    { width: 300, height: 200, fit: "cover", quality: 80, format: "jpeg" },
    "/a.jpg?imageMogr2/thumbnail/!300x200r/gravity/center/crop/300x200/quality/80/format/jpg",
  ],
  ["/a.jpg", { width: 300, height: 200, fit: "outside" }, "/a.jpg?imageMogr2/thumbnail/!300x200r"],
  ["/a.jpg", { width: 300, height: 200, fit: "inside" }, "/a.jpg?imageMogr2/thumbnail/300x200"],
  ["/a.jpg", { width: 300, height: 200, fit: "fill", rotate: 90 }, "/a.jpg?imageMogr2/thumbnail/300x200!/rotate/90"],
  ["/a.jpg", {}, "/a.jpg"],
  ["https://other.test/a.jpg", { width: 300 }, "https://other.test/a.jpg"],
]

test.each(rows)("edgeonePages %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("edgeonePages puts options.origin before a local src", () => {
  expect(url("/a.jpg", { width: 300 }, { origin: "https://site.edgeone.app/" })).toBe(
    "https://site.edgeone.app/a.jpg?imageMogr2/thumbnail/300x",
  )
})
