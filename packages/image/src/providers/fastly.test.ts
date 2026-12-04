import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./fastly.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}, baseURL = "/") =>
  provider.getImage(src, { modifiers, options, baseURL })

// https://www.fastly.com/documentation/reference/io/ (`width`, `height`, `quality`, `format`), https://www.fastly.com/documentation/reference/io/fit/ (`fit=bounds|cover|crop`), https://www.fastly.com/documentation/reference/io/auto/ (`auto=webp`) and https://www.fastly.com/documentation/reference/io/orient/ (`orient=r|l|hv`)
const www = { origin: "https://www.example.com" }
const rows: [src: string, modifiers: ImageModifiers, options: Record<string, unknown>, url: string][] = [
  ["/a.jpg", { width: 300 }, {}, "/a.jpg?width=300&auto=webp"],
  ["/a.jpg", { width: 300 }, www, "https://www.example.com/a.jpg?width=300&auto=webp"],
  [
    "/a.jpg",
    { width: 300, height: 200, fit: "cover", format: "avif", quality: 80 },
    www,
    "https://www.example.com/a.jpg?width=300&height=200&fit=crop&format=avif&quality=80",
  ],
  [
    "/a.jpg",
    { width: 300, height: 200, fit: "inside", format: "jpeg" },
    www,
    "https://www.example.com/a.jpg?width=300&height=200&fit=bounds&format=jpg",
  ],
  ["/a.jpg", { width: 300, rotate: 90 }, www, "https://www.example.com/a.jpg?width=300&auto=webp&orient=r"],
  ["/a.jpg", { width: 300, rotate: 180 }, www, "https://www.example.com/a.jpg?width=300&auto=webp&orient=hv"],
  ["/a.jpg", { width: 300, rotate: 270 }, www, "https://www.example.com/a.jpg?width=300&auto=webp&orient=l"],
  ["https://www.example.com/a.jpg?x=1", { width: 300 }, {}, "https://www.example.com/a.jpg?x=1&width=300&auto=webp"],
]

test.each(rows)("fastly %s %j %j is %s", (src, modifiers, options, expected) => {
  expect(url(src, modifiers, options)).toBe(expected)
})

test("fastly reads a local src below app.baseURL", () => {
  expect(url("/app/a.jpg", { width: 300 }, {}, "/app/")).toBe("/app/a.jpg?width=300&auto=webp")
})
