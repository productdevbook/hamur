import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./caisy.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}, baseURL = "/") =>
  provider.getImage(src, { modifiers, options, baseURL })

// https://caisy.io/developer/docs/libraries/rendering-images (`w`, `h`, `q`)
const asset = "https://assets.caisy.io/assets/b76210be/056c27e2/d83ea6f0.jpg"
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [asset, { width: 512 }, `${asset}?w=512`],
  [asset, { width: 512, height: 512, quality: 90 }, `${asset}?w=512&h=512&q=90`],
  [asset, { width: 512, height: 256, fit: "cover", format: "webp" }, `${asset}?w=512&h=256`],
  ["/assets/b76210be/056c27e2/d83ea6f0.jpg", { width: 512 }, `${asset}?w=512`],
  [asset, {}, asset],
]

test.each(rows)("caisy %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("caisy takes options.origin", () => {
  expect(url("/a.jpg", { width: 10 }, { origin: "https://assets.example.com" })).toBe(
    "https://assets.example.com/a.jpg?w=10",
  )
})
