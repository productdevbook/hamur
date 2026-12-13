import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./prismic.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://prismic.io/docs/technologies/image-api (imgix parameters on `images.prismic.io`: `w`, `h`, `fit`, `fm`, `q`, `rot`, `flip`, `auto`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/repo/abc_photo.jpg", { width: 300 }, "https://images.prismic.io/repo/abc_photo.jpg?w=300&auto=compress,format"],
  [
    "/repo/abc_photo.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    "https://images.prismic.io/repo/abc_photo.jpg?w=300&h=200&fit=crop&fm=webp&q=80",
  ],
  [
    "/repo/abc_photo.jpg",
    { width: 300, height: 200, fit: "inside", format: "jpeg", rotate: 90, flip: true, flop: true },
    "https://images.prismic.io/repo/abc_photo.jpg?w=300&h=200&fit=clip&fm=jpg&rot=270&flip=hv",
  ],
  [
    "https://images.prismic.io/repo/abc_photo.jpg?auto=format,compress&rect=0,0,800,600&w=1200",
    { width: 300, height: 200, fit: "contain" },
    "https://images.prismic.io/repo/abc_photo.jpg?rect=0,0,800,600&w=300&h=200&fit=fill&auto=compress,format",
  ],
  [
    "https://images.prismic.io/repo/abc_photo.jpg?w=1200",
    { fit: "fill", format: "png" },
    "https://images.prismic.io/repo/abc_photo.jpg?w=1200&fit=scale&fm=png",
  ],
]

test.each(rows)("prismic %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("prismic is served from options.origin", () => {
  expect(url("/repo/a.jpg", { width: 300 }, { origin: "https://img.example.com/" })).toBe(
    "https://img.example.com/repo/a.jpg?w=300&auto=compress,format",
  )
})
