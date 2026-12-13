import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./flyimg.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://flyimg.example.com", sourceURL: "https://www.example.com" },
  baseURL = "/",
) => provider.getImage(src, { modifiers, options, baseURL })

// https://docs.flyimg.io/url-options/ (`w_`, `h_`, `q_`, `o_`, `r_`, `c_1`, `par_0`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [
    "/images/photo.jpg",
    { width: 300 },
    "https://flyimg.example.com/upload/w_300/https://www.example.com/images/photo.jpg",
  ],
  [
    "/photo.jpg",
    { width: 300, height: 200, quality: 85, format: "webp" },
    "https://flyimg.example.com/upload/w_300,h_200,q_85,o_webp/https://www.example.com/photo.jpg",
  ],
  [
    "/photo.jpg",
    { width: 300, height: 200, format: "jpeg", rotate: 90, fit: "cover" },
    "https://flyimg.example.com/upload/w_300,h_200,o_jpg,r_90,c_1/https://www.example.com/photo.jpg",
  ],
  [
    "/photo.jpg",
    { width: 300, height: 200, fit: "fill" },
    "https://flyimg.example.com/upload/w_300,h_200,par_0/https://www.example.com/photo.jpg",
  ],
  [
    "/photo.jpg",
    { width: 300, height: 200, fit: "contain" },
    "https://flyimg.example.com/upload/w_300,h_200/https://www.example.com/photo.jpg",
  ],
  [
    "/photo.jpg",
    { width: 300, height: 200, fit: "inside" },
    "https://flyimg.example.com/upload/w_300,h_200/https://www.example.com/photo.jpg",
  ],
  [
    "/photo.jpg",
    { width: 300, height: 200, fit: "outside" },
    "https://flyimg.example.com/upload/w_300,h_200/https://www.example.com/photo.jpg",
  ],
  ["/photo.jpg", {}, "https://flyimg.example.com/upload/-/https://www.example.com/photo.jpg"],
  [
    "https://cdn.example.org/a.jpg",
    { width: 300 },
    "https://flyimg.example.com/upload/w_300/https://cdn.example.org/a.jpg",
  ],
]

test.each(rows)("flyimg %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("flyimg options.processType path asks for the cached file's path", () => {
  expect(url("https://a.test/a.jpg", { width: 10 }, { origin: "https://f.test", processType: "path" })).toBe(
    "https://f.test/path/w_10/https://a.test/a.jpg",
  )
})

test("flyimg needs options.origin, and options.sourceURL for a local src", () => {
  expect(() => url("/a.jpg", {}, { sourceURL: "https://a.test" })).toThrow(
    "image.providers.flyimg.options.origin is required",
  )
  expect(() => url("/a.jpg", {}, { origin: "https://f.test" })).toThrow(
    "image.providers.flyimg.options.sourceURL is required",
  )
})
