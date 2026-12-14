import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./glide.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://glide.thephpleague.com/2.0/api/size/ (`w`, `h`, `fit=contain|max|fill|stretch|crop`), https://glide.thephpleague.com/2.0/api/encode/ (`fm`, `q`) and https://glide.thephpleague.com/2.0/api/flip/ (`flip=v|h|both`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/img/kayaks.jpg", { width: 300 }, "/img/kayaks.jpg?w=300"],
  [
    "/img/kayaks.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    "/img/kayaks.jpg?w=300&h=200&fit=crop&fm=webp&q=80",
  ],
  [
    "/img/kayaks.jpg",
    { width: 300, height: 200, fit: "inside", format: "jpeg" },
    "/img/kayaks.jpg?w=300&h=200&fit=contain&fm=jpg",
  ],
  ["/img/kayaks.jpg", { width: 300, height: 200, fit: "contain" }, "/img/kayaks.jpg?w=300&h=200&fit=fill"],
  ["/img/kayaks.jpg", { width: 300, height: 200, fit: "fill" }, "/img/kayaks.jpg?w=300&h=200&fit=stretch"],
  ["/img/kayaks.jpg", { width: 300, flip: true }, "/img/kayaks.jpg?w=300&flip=v"],
  ["/img/kayaks.jpg", { width: 300, flop: true }, "/img/kayaks.jpg?w=300&flip=h"],
  ["/img/kayaks.jpg", { width: 300, flip: true, flop: true }, "/img/kayaks.jpg?w=300&flip=both"],
  ["https://glide.example/img/a.jpg?x=1", { width: 300 }, "https://glide.example/img/a.jpg?x=1&w=300"],
]

test.each(rows)("glide %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("glide is served from options.origin", () => {
  expect(url("/img/a.jpg", { width: 300 }, { origin: "https://glide.example/1.0/" })).toBe(
    "https://glide.example/1.0/img/a.jpg?w=300",
  )
})
