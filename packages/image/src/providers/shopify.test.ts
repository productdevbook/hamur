import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./shopify.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://shopify.dev/docs/api/liquid/filters/image_url (`width`, `height`, `crop=center`, `format=jpg|pjpg`, `quality` 10 to 90)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/s/files/1/a.png", {}, "https://cdn.shopify.com/s/files/1/a.png"],
  ["/s/files/1/a.png", { width: 300 }, "https://cdn.shopify.com/s/files/1/a.png?width=300"],
  [
    "https://cdn.shopify.com/s/files/1/a.png?v=1700000000",
    { width: 300, height: 200, fit: "cover", format: "jpeg", quality: 80 },
    "https://cdn.shopify.com/s/files/1/a.png?v=1700000000&width=300&height=200&crop=center&format=jpg&quality=80",
  ],
  [
    "/s/files/1/a.png",
    { width: 300, height: 200, fit: "inside", quality: 100 },
    "https://cdn.shopify.com/s/files/1/a.png?width=300&height=200&quality=90",
  ],
  ["/s/files/1/a.png", { width: 300, quality: 1 }, "https://cdn.shopify.com/s/files/1/a.png?width=300&quality=10"],
  ["https://cdn.shopify.com/a.png?width=1000", { width: 300 }, "https://cdn.shopify.com/a.png?width=300"],
]

test.each(rows)("shopify %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("shopify is served from options.origin", () => {
  expect(url("/a.png", { width: 300 }, { origin: "https://shop.example.com/cdn" })).toBe(
    "https://shop.example.com/cdn/a.png?width=300",
  )
})
