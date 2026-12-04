import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./weserv.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://wsrv.nl/docs/ (`url`, `w`, `h`), https://wsrv.nl/docs/fit (`fit=inside|outside|cover|fill|contain`), https://wsrv.nl/docs/format (`output=jpg|png|webp`, `q`) and https://wsrv.nl/docs/orientation (`ro`, `flip`, `flop`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [
    "https://example.com/lichtenstein.jpg",
    { width: 300 },
    "https://wsrv.nl/?url=https%3A%2F%2Fexample.com%2Flichtenstein.jpg&w=300",
  ],
  [
    "https://example.com/lichtenstein.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    "https://wsrv.nl/?url=https%3A%2F%2Fexample.com%2Flichtenstein.jpg&w=300&h=200&fit=cover&output=webp&q=80",
  ],
  [
    "https://example.com/lichtenstein.jpg",
    { width: 300, height: 200, fit: "outside", format: "jpeg" },
    "https://wsrv.nl/?url=https%3A%2F%2Fexample.com%2Flichtenstein.jpg&w=300&h=200&fit=outside&output=jpg",
  ],
  [
    "https://example.com/lichtenstein.jpg",
    { width: 300, rotate: 90, flip: true, flop: true },
    "https://wsrv.nl/?url=https%3A%2F%2Fexample.com%2Flichtenstein.jpg&w=300&ro=90&flip&flop",
  ],
  [
    "https://example.com/lichtenstein.jpg?x=1",
    {},
    "https://wsrv.nl/?url=https%3A%2F%2Fexample.com%2Flichtenstein.jpg%3Fx%3D1",
  ],
]

test.each(rows)("weserv %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("weserv reads a local src from options.sourceURL and is served from options.origin", () => {
  const options = { sourceURL: "https://example.com/", origin: "https://img.example.com" }
  expect(url("/a.jpg", { width: 300 }, options)).toBe(
    "https://img.example.com/?url=https%3A%2F%2Fexample.com%2Fa.jpg&w=300",
  )
  expect(() => url("/a.jpg", {})).toThrow("image.providers.weserv.options.sourceURL is required")
})
