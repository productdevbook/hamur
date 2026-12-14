import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./umbraco.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://cms.example.com" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://docs.sixlabors.com/articles/imagesharp.web/processingcommands.html (`width`, `height`, `rmode` crop|pad|max|min|stretch, `format`, `quality`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/media/a.jpg", { width: 300 }, "https://cms.example.com/media/a.jpg?width=300"],
  [
    "/media/a.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    "https://cms.example.com/media/a.jpg?width=300&height=200&rmode=crop&format=webp&quality=80",
  ],
  [
    "/media/a.jpg",
    { width: 300, height: 200, fit: "contain" },
    "https://cms.example.com/media/a.jpg?width=300&height=200&rmode=pad",
  ],
  [
    "/media/a.jpg",
    { width: 300, height: 200, fit: "fill" },
    "https://cms.example.com/media/a.jpg?width=300&height=200&rmode=stretch",
  ],
  [
    "/media/a.jpg",
    { width: 300, height: 200, fit: "inside" },
    "https://cms.example.com/media/a.jpg?width=300&height=200&rmode=max",
  ],
  [
    "/media/a.jpg",
    { width: 300, height: 200, fit: "outside", format: "jpeg" },
    "https://cms.example.com/media/a.jpg?width=300&height=200&rmode=min&format=jpg",
  ],
  ["/media/a.jpg", {}, "https://cms.example.com/media/a.jpg"],
  ["https://other.test/a.jpg", { width: 300 }, "https://other.test/a.jpg"],
]

test.each(rows)("umbraco %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("umbraco without options.origin keeps a local src on the app's own origin", () => {
  expect(url("/media/a.jpg", { width: 300 }, {})).toBe("/media/a.jpg?width=300")
})
