import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./twicpics.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://demo.twic.pics" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://www.twicpics.com/docs/reference/transformations (`?twic=v1/resize=150`, `contain=150x100` fits inside, `cover`, `turn=90`, `flip=x|y|both`, `output=webp|jpeg|png|avif`, `quality=1..100`, transformations chained with `/`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/products/bag.jpg", { width: 300 }, "https://demo.twic.pics/products/bag.jpg?twic=v1/resize=300"],
  [
    "/products/bag.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    "https://demo.twic.pics/products/bag.jpg?twic=v1/cover=300x200/output=webp/quality=80",
  ],
  [
    "/products/bag.jpg",
    { width: 300, flip: true, flop: true },
    "https://demo.twic.pics/products/bag.jpg?twic=v1/flip=both/resize=300",
  ],
  [
    "/products/bag.jpg",
    { width: 300, flop: true },
    "https://demo.twic.pics/products/bag.jpg?twic=v1/flip=x/resize=300",
  ],
  [
    "/products/bag.jpg",
    { width: 300, height: 200, fit: "inside", format: "jpeg" },
    "https://demo.twic.pics/products/bag.jpg?twic=v1/contain=300x200/output=jpeg",
  ],
  [
    "/products/bag.jpg",
    { width: 300, height: 200, fit: "fill", rotate: 90 },
    "https://demo.twic.pics/products/bag.jpg?twic=v1/turn=90/resize=300x200",
  ],
  ["/products/bag.jpg", { quality: 70 }, "https://demo.twic.pics/products/bag.jpg?twic=v1/quality=70"],
  ["/products/bag.jpg", {}, "https://demo.twic.pics/products/bag.jpg"],
  ["https://demo.twic.pics/a.jpg?x=1", { width: 300 }, "https://demo.twic.pics/a.jpg?x=1&twic=v1/resize=300"],
]

test.each(rows)("twicpics %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("twicpics needs options.origin for a local src", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.twicpics.options.origin is required")
})
