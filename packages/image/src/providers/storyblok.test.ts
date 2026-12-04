import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./storyblok.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://www.storyblok.com/docs/api/image-service (`<asset URL>/m/`, `/m/500x300`, `filters:FILTER1(VALUE):FILTER2(VALUE)`), https://storyblok.com/docs/api/image-service/operations/resize.md (`0` for the open side, `/m/800x0`) and https://www.storyblok.com/docs/api/image-service/operations/fit-in (`fit-in`)
const asset = "f/212319/3174x2381/f525b9e092/demo-sunflower.png"
const base = `https://a.storyblok.com/${asset}/m`
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [`/${asset}`, { width: 500, height: 300 }, `${base}/500x300`],
  [`/${asset}`, { width: 800 }, `${base}/800x0`],
  [`/${asset}`, { width: 300, height: 200, fit: "cover" }, `${base}/300x200`],
  [`/${asset}`, { width: 300, height: 200, fit: "inside" }, `${base}/fit-in/300x200`],
  [`/${asset}`, { width: 300, format: "webp", quality: 80 }, `${base}/300x0/filters:format(webp):quality(80)`],
  [`/${asset}`, { format: "avif" }, `${base}/filters:format(avif)`],
  [`/${asset}`, {}, `${base}/`],
  [`https://a.storyblok.com/${asset}`, { width: 500, height: 300 }, `${base}/500x300`],
]

test.each(rows)("storyblok %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("storyblok takes options.origin", () => {
  expect(url(`/${asset}`, { width: 300 }, { origin: "https://a-us.storyblok.com/" })).toBe(
    `https://a-us.storyblok.com/${asset}/m/300x0`,
  )
})
