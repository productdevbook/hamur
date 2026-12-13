import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./wagtail.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://cms.example.com" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://docs.wagtail.org/en/stable/topics/images.html (`fill-WxH`, `max-WxH`, `min-WxH`, `width-N`, `height-N`, `original`, `format-webp`, `webpquality-N`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/images/3", { width: 300 }, "https://cms.example.com/images/3/width-300/"],
  ["/images/3", { height: 200 }, "https://cms.example.com/images/3/height-200/"],
  ["/images/3", {}, "https://cms.example.com/images/3/original/"],
  [
    "/images/3",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 70 },
    "https://cms.example.com/images/3/fill-300x200|format-webp|webpquality-70/",
  ],
  ["/images/3", { width: 300, height: 200, fit: "inside" }, "https://cms.example.com/images/3/max-300x200/"],
  [
    "/images/3",
    { width: 300, height: 200, fit: "outside", format: "jpeg", quality: 60 },
    "https://cms.example.com/images/3/min-300x200|format-jpeg|jpegquality-60/",
  ],
  ["/images/3", { width: 300, format: "png", quality: 60 }, "https://cms.example.com/images/3/width-300|format-png/"],
  ["/images/3", { width: 300, quality: 60 }, "https://cms.example.com/images/3/width-300/"],
]

test.each(rows)("wagtail %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("wagtail without options.origin throws", () => {
  expect(() => url("/images/3", {}, {})).toThrow("image.providers.wagtail.options.origin is required")
})
