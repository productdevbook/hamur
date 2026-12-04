import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./strapi.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "http://localhost:1337" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://docs.strapi.io/cms/features/media-library (default responsive breakpoints large 1000, medium 750, small 500; the `small_` file name prefix is Strapi's convention, which that page does not show)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/uploads/photo_8fa6d.jpg", { width: 200 }, "http://localhost:1337/uploads/small_photo_8fa6d.jpg"],
  ["/uploads/photo_8fa6d.jpg", { width: 500 }, "http://localhost:1337/uploads/small_photo_8fa6d.jpg"],
  ["/uploads/photo_8fa6d.jpg", { width: 501 }, "http://localhost:1337/uploads/medium_photo_8fa6d.jpg"],
  ["/uploads/photo_8fa6d.jpg", { width: 640 }, "http://localhost:1337/uploads/medium_photo_8fa6d.jpg"],
  ["/uploads/photo_8fa6d.jpg", { width: 1000 }, "http://localhost:1337/uploads/large_photo_8fa6d.jpg"],
  ["/uploads/photo_8fa6d.jpg", { width: 1001 }, "http://localhost:1337/uploads/photo_8fa6d.jpg"],
  ["/uploads/photo_8fa6d.jpg", {}, "http://localhost:1337/uploads/photo_8fa6d.jpg"],
  [
    "https://cms.example.com/uploads/photo_8fa6d.jpg",
    { width: 500 },
    "https://cms.example.com/uploads/small_photo_8fa6d.jpg",
  ],
]

test.each(rows)("strapi %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("strapi without options.origin keeps a local src on the app's own origin", () => {
  expect(url("/uploads/photo_8fa6d.jpg", { width: 500 }, {})).toBe("/uploads/small_photo_8fa6d.jpg")
})
