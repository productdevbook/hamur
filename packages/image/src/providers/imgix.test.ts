import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./imgix.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://assets.imgix.net" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://docs.imgix.com/en-US/apis/rendering/size/fit (`fit=crop|clip|fill|scale`), https://docs.imgix.com/en-US/apis/rendering/format/fm (`fm`, `auto=format`), https://docs.imgix.com/en-US/apis/rendering/rotation/rot (`rot`, counter-clockwise), https://docs.imgix.com/en-US/apis/rendering/rotation/flip (`flip=h|v|hv`) and https://docs.imgix.com/en-US/getting-started/setup/creating-sources/web-proxy (the whole URL in the path; the encoding is this file's own choice)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/blueberries.jpg", { width: 300 }, "https://assets.imgix.net/blueberries.jpg?w=300&auto=format"],
  [
    "/blueberries.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    "https://assets.imgix.net/blueberries.jpg?w=300&h=200&fit=crop&fm=webp&q=80",
  ],
  [
    "/blueberries.jpg",
    { width: 300, height: 200, fit: "inside", format: "jpeg" },
    "https://assets.imgix.net/blueberries.jpg?w=300&h=200&fit=clip&fm=jpg",
  ],
  [
    "/blueberries.jpg",
    { width: 300, height: 200, fit: "contain" },
    "https://assets.imgix.net/blueberries.jpg?w=300&h=200&fit=fill&auto=format",
  ],
  [
    "/blueberries.jpg",
    { width: 300, height: 200, fit: "fill", rotate: 90, flip: true },
    "https://assets.imgix.net/blueberries.jpg?w=300&h=200&fit=scale&auto=format&rot=270&flip=v",
  ],
  [
    "/blueberries.jpg",
    { width: 300, rotate: 180 },
    "https://assets.imgix.net/blueberries.jpg?w=300&auto=format&rot=180",
  ],
  ["/blueberries.jpg", { width: 300, flop: true }, "https://assets.imgix.net/blueberries.jpg?w=300&auto=format&flip=h"],
  [
    "/blueberries.jpg",
    { width: 300, flip: true, flop: true },
    "https://assets.imgix.net/blueberries.jpg?w=300&auto=format&flip=hv",
  ],
  [
    "https://example.com/a.jpg",
    { width: 300 },
    "https://assets.imgix.net/https%3A%2F%2Fexample.com%2Fa.jpg?w=300&auto=format",
  ],
]

test.each(rows)("imgix %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("imgix needs options.origin", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.imgix.options.origin is required")
})
