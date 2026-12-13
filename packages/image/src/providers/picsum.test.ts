import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./picsum.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://picsum.photos/ (`/<width>/<height>`, `/id/<id>/`, `/seed/<seed>/`, `.jpg` or `.webp`, `?grayscale`, `?blur=<1-10>`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/", { width: 200 }, "https://picsum.photos/200"],
  ["/", { width: 200, height: 300 }, "https://picsum.photos/200/300"],
  ["/", { height: 300 }, "https://picsum.photos/300"],
  ["id/237", { width: 200, height: 300 }, "https://picsum.photos/id/237/200/300"],
  ["/seed/picsum", { width: 200, height: 300, format: "webp" }, "https://picsum.photos/seed/picsum/200/300.webp"],
  ["id/237", { width: 200, format: "jpeg" }, "https://picsum.photos/id/237/200.jpg"],
  ["id/870", { width: 300, height: 200, grayscale: true }, "https://picsum.photos/id/870/300/200?grayscale"],
  ["id/1025", { width: 250, blur: 5 }, "https://picsum.photos/id/1025/250?blur=5"],
  ["id/1025", { width: 250, blur: 50, grayscale: true }, "https://picsum.photos/id/1025/250?grayscale&blur=10"],
  ["/photo.jpg", { width: 200 }, "https://picsum.photos/200"],
  ["id/237", {}, "id/237"],
  ["https://example.com/a.jpg", { width: 200 }, "https://example.com/a.jpg"],
]

test.each(rows)("picsum %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("picsum is served from options.origin", () => {
  expect(url("/", { width: 200 }, { origin: "https://picsum.example/" })).toBe("https://picsum.example/200")
})
