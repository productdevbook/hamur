import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./ipx.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://ipx.example.com" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://github.com/unjs/ipx: `/<modifiers>/<id>`, modifiers joined by `,` and arguments by `_`: `w_`, `h_`, `s_WxH`, `fit_`, `f_`, `q_`, `rotate_`, `flip`, `flop`, and `_` for none
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/scene.jpg", { width: 160 }, "https://ipx.example.com/w_160/scene.jpg"],
  ["/scene.jpg", { height: 120 }, "https://ipx.example.com/h_120/scene.jpg"],
  ["/scene.jpg", { width: 200, height: 200 }, "https://ipx.example.com/s_200x200/scene.jpg"],
  [
    "/scene.jpg",
    { width: 300, height: 150, fit: "contain" },
    "https://ipx.example.com/s_300x150,fit_contain/scene.jpg",
  ],
  ["/photo.jpg", { format: "webp", quality: 10 }, "https://ipx.example.com/f_webp,q_10/photo.jpg"],
  ["/photo.jpg", { format: "jpeg" }, "https://ipx.example.com/f_jpg/photo.jpg"],
  ["/scene.jpg", { rotate: 90 }, "https://ipx.example.com/rotate_90/scene.jpg"],
  ["/scene.jpg", { width: 160, flip: true, flop: true }, "https://ipx.example.com/w_160,flip,flop/scene.jpg"],
  ["/static/buffalo.png", {}, "https://ipx.example.com/_/static/buffalo.png"],
  ["https://picsum.photos/1000", { width: 512 }, "https://ipx.example.com/w_512/https://picsum.photos/1000"],
]

test.each(rows)("ipx %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("ipx strips the app's baseURL and a trailing slash of the origin", () => {
  const options = { origin: "https://ipx.example.com/" }
  expect(provider.getImage("/app/a.jpg?v=1", { modifiers: { width: 160 }, options, baseURL: "/app/" })).toBe(
    "https://ipx.example.com/w_160/a.jpg",
  )
})

test("ipx needs options.origin", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.ipx.options.origin is required")
  expect(() => url("/a.jpg", {}, {})).toThrow(expect.objectContaining({ code: "HAMUR_E6015" }))
})
