import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./uploadcare.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://uploadcare.com/docs/transformations/image/resize-crop/ (`-/resize/320x/`, `-/scale_crop/1024x1024/center/`), https://uploadcare.com/docs/transformations/image/compression/ (`-/format/webp|jpeg|png|auto/`, `-/quality/lightest|lighter|normal|better|best/`) and https://uploadcare.com/docs/transformations/image/rotate-flip/ (`-/rotate/90/`, counter-clockwise)
const uuid = "85b5644f-e692-4855-9db0-8c5a83096e25"
const base = `https://ucarecdn.com/${uuid}`
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [`/${uuid}/`, { width: 300 }, `${base}/-/resize/300x/-/format/auto/`],
  [`/${uuid}/photo.jpg`, { width: 300, height: 200, fit: "inside" }, `${base}/-/resize/300x200/-/format/auto/`],
  [
    `/${uuid}/`,
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    `${base}/-/scale_crop/300x200/center/-/format/webp/-/quality/better/`,
  ],
  [`/${uuid}/`, { width: 300, format: "jpeg", quality: 20 }, `${base}/-/resize/300x/-/format/jpeg/-/quality/lightest/`],
  [`/${uuid}/`, { width: 300, quality: 50 }, `${base}/-/resize/300x/-/format/auto/-/quality/normal/`],
  [`/${uuid}/`, { width: 300, rotate: 90 }, `${base}/-/rotate/270/-/resize/300x/-/format/auto/`],
  [`https://ucarecdn.com/${uuid}/photo.jpg`, { width: 300 }, `${base}/-/resize/300x/-/format/auto/`],
]

test.each(rows)("uploadcare %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("uploadcare takes options.origin", () => {
  expect(url(`/${uuid}/`, { width: 300 }, { origin: "https://cdn.example.com" })).toBe(
    `https://cdn.example.com/${uuid}/-/resize/300x/-/format/auto/`,
  )
})
