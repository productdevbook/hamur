import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./gumlet.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://demo.gumlet.io" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://docs.gumlet.com/reference/image-transform-size (`w`, `h`, `mode=fit|crop|stretch|min|fill`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/sea.jpeg", { width: 300 }, "https://demo.gumlet.io/sea.jpeg?w=300&format=auto"],
  [
    "/sea.jpeg",
    { width: 300, height: 500, fit: "cover", format: "webp", quality: 80 },
    "https://demo.gumlet.io/sea.jpeg?w=300&h=500&mode=crop&format=webp&q=80",
  ],
  [
    "/sea.jpeg",
    { width: 300, height: 500, fit: "inside", format: "jpeg" },
    "https://demo.gumlet.io/sea.jpeg?w=300&h=500&mode=fit&format=jpg",
  ],
  [
    "/sea.jpeg",
    { width: 300, height: 500, fit: "contain" },
    "https://demo.gumlet.io/sea.jpeg?w=300&h=500&mode=fill&format=auto",
  ],
  [
    "/sea.jpeg",
    { width: 300, height: 500, fit: "fill" },
    "https://demo.gumlet.io/sea.jpeg?w=300&h=500&mode=stretch&format=auto",
  ],
  [
    "/sea.jpeg",
    { width: 300, height: 500, fit: "outside" },
    "https://demo.gumlet.io/sea.jpeg?w=300&h=500&mode=min&format=auto",
  ],
  ["https://demo.gumlet.io/sea.jpeg", { width: 300 }, "https://demo.gumlet.io/sea.jpeg?w=300&format=auto"],
]

test.each(rows)("gumlet %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("gumlet needs options.origin", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.gumlet.options.origin is required")
})
