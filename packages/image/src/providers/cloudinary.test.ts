import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./cloudinary.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = { cloudName: "demo" }) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://cloudinary.com/documentation/transformation_reference (`w_`, `h_`, `c_fill|fit|pad|scale`, `q_`, `f_`), https://cloudinary.com/documentation/transformation_reference_a_angle (`a_hflip.45`: modes joined by a dot) and https://cloudinary.com/documentation/fetch_remote_images (`image/fetch/<transformations>/<url>`, `?` escaped as `%3F`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/sample.jpg", { width: 400 }, "https://res.cloudinary.com/demo/image/upload/f_auto,w_400/sample.jpg"],
  [
    "/sample.jpg",
    { width: 400, height: 250, fit: "cover" },
    "https://res.cloudinary.com/demo/image/upload/f_auto,c_fill,w_400,h_250/sample.jpg",
  ],
  [
    "/sample.jpg",
    { width: 400, height: 250, fit: "inside", format: "webp", quality: 80 },
    "https://res.cloudinary.com/demo/image/upload/f_webp,c_fit,w_400,h_250,q_80/sample.jpg",
  ],
  [
    "/folder/sample.jpg",
    { width: 400, height: 250, fit: "contain", format: "jpeg" },
    "https://res.cloudinary.com/demo/image/upload/f_jpg,c_pad,w_400,h_250/folder/sample.jpg",
  ],
  [
    "/sample.jpg",
    { width: 400, height: 250, fit: "fill", rotate: 90 },
    "https://res.cloudinary.com/demo/image/upload/f_auto,c_scale,w_400,h_250,a_90/sample.jpg",
  ],
  [
    "/sample.jpg",
    { width: 400, rotate: 90, flip: true, flop: true },
    "https://res.cloudinary.com/demo/image/upload/f_auto,w_400,a_vflip.hflip.90/sample.jpg",
  ],
  [
    "https://upload.wikimedia.org/a.jpg",
    { width: 300 },
    "https://res.cloudinary.com/demo/image/fetch/f_auto,w_300/https://upload.wikimedia.org/a.jpg",
  ],
  [
    "https://example.com/a.jpg?x=1",
    { width: 300 },
    "https://res.cloudinary.com/demo/image/fetch/f_auto,w_300/https%3A%2F%2Fexample.com%2Fa.jpg%3Fx%3D1",
  ],
]

test.each(rows)("cloudinary %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("cloudinary needs options.cloudName", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.cloudinary.options.cloudName is required")
})
