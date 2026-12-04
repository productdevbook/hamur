import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./imagekit.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://ik.imagekit.io/demo/" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://imagekit.io/docs/image-resize-and-crop (`?tr=` form, `w-`, `h-`, default `c-maintain_ratio` = resize and crop to the exact size, `c-at_max`, `c-at_least`, `c-force`, `cm-pad_resize`), https://imagekit.io/docs/image-optimization (`f-auto|jpg|webp|avif|png`, `q-`) and https://imagekit.io/docs/effects-and-enhancements (`rt-90` is clockwise)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/default-image.jpg", { width: 300 }, "https://ik.imagekit.io/demo/default-image.jpg?tr=w-300,f-auto"],
  [
    "/default-image.jpg",
    { width: 300, height: 200, fit: "inside", format: "webp", quality: 80 },
    "https://ik.imagekit.io/demo/default-image.jpg?tr=w-300,h-200,c-at_max,f-webp,q-80",
  ],
  [
    "/default-image.jpg",
    { width: 300, height: 200, fit: "outside", format: "jpeg" },
    "https://ik.imagekit.io/demo/default-image.jpg?tr=w-300,h-200,c-at_least,f-jpg",
  ],
  [
    "/default-image.jpg",
    { width: 300, height: 200, fit: "contain" },
    "https://ik.imagekit.io/demo/default-image.jpg?tr=w-300,h-200,cm-pad_resize,f-auto",
  ],
  [
    "/default-image.jpg",
    { width: 300, height: 200, fit: "fill", rotate: 90 },
    "https://ik.imagekit.io/demo/default-image.jpg?tr=w-300,h-200,c-force,f-auto,rt-90",
  ],
  [
    "/default-image.jpg",
    { width: 300, height: 200, fit: "cover" },
    "https://ik.imagekit.io/demo/default-image.jpg?tr=w-300,h-200,c-maintain_ratio,f-auto",
  ],
  [
    "https://example.com/a.jpg?x=1",
    { width: 300 },
    "https://ik.imagekit.io/demo/https://example.com/a.jpg?x=1&tr=w-300,f-auto",
  ],
]

test.each(rows)("imagekit %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("imagekit needs options.origin", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.imagekit.options.origin is required")
})
