import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./netlifyLargeMedia.ts"

const url = (src: string, modifiers: ImageModifiers) => provider.getImage(src, { modifiers, options: {}, baseURL: "/" })

// https://docs.netlify.com/build/large-media/transform-images/ (`nf_resize=fit` with `w` or `h`; `nf_resize=smartcrop` with both)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/a.jpg", { width: 300 }, "/a.jpg?nf_resize=fit&w=300"],
  ["/a.jpg", { height: 200 }, "/a.jpg?nf_resize=fit&h=200"],
  ["/a.jpg", { width: 300, height: 200, fit: "cover" }, "/a.jpg?nf_resize=smartcrop&w=300&h=200"],
  ["/a.jpg", { width: 300, height: 200, fit: "inside" }, "/a.jpg?nf_resize=fit&w=300&h=200"],
  ["/a.jpg", { width: 300, fit: "cover" }, "/a.jpg?nf_resize=fit&w=300"],
  ["/a.jpg", { quality: 80 }, "/a.jpg"],
  ["https://other.test/a.jpg", { width: 300 }, "https://other.test/a.jpg"],
]

test.each(rows)("netlifyLargeMedia %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})
