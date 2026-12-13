import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./imageengine.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://xxxxx.imgeng.in" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://imageengine.io/docs/directives (`imgeng=/w_<n>/h_<n>/m_box|cropbox|letterbox|stretch/f_<format>/cmpr_<n>`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/images/a.jpg", {}, "https://xxxxx.imgeng.in/images/a.jpg"],
  ["/images/a.jpg", { width: 300 }, "https://xxxxx.imgeng.in/images/a.jpg?imgeng=/w_300"],
  [
    "/images/a.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    "https://xxxxx.imgeng.in/images/a.jpg?imgeng=/w_300/h_200/m_cropbox/f_webp/cmpr_20",
  ],
  [
    "/images/a.jpg",
    { width: 300, height: 200, fit: "inside", format: "jpeg" },
    "https://xxxxx.imgeng.in/images/a.jpg?imgeng=/w_300/h_200/m_box/f_jpg",
  ],
  [
    "/images/a.jpg",
    { width: 300, height: 200, fit: "contain" },
    "https://xxxxx.imgeng.in/images/a.jpg?imgeng=/w_300/h_200/m_letterbox",
  ],
  [
    "/images/a.jpg",
    { width: 300, height: 200, fit: "fill", quality: 100 },
    "https://xxxxx.imgeng.in/images/a.jpg?imgeng=/w_300/h_200/m_stretch/cmpr_0",
  ],
  ["https://xxxxx.imgeng.in/a.jpg?x=1", { width: 300 }, "https://xxxxx.imgeng.in/a.jpg?x=1&imgeng=/w_300"],
]

test.each(rows)("imageengine %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("imageengine needs options.origin", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.imageengine.options.origin is required")
})
