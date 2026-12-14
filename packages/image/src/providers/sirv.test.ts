import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./sirv.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://demo.sirv.com" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://sirv.com/help/articles/dynamic-imaging/ (`w`, `h`, `q`, `format`, `scale.option` fit|fill|ignore, `rotate` -180 to 180, `flip`, `flop`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/a.jpg", { width: 300 }, "https://demo.sirv.com/a.jpg?w=300"],
  [
    "/a.jpg",
    { width: 300, height: 200, fit: "cover", format: "jpeg", quality: 80 },
    "https://demo.sirv.com/a.jpg?w=300&h=200&scale.option=fill&format=jpg&q=80",
  ],
  ["/a.jpg", { width: 300, height: 200, fit: "inside" }, "https://demo.sirv.com/a.jpg?w=300&h=200&scale.option=fit"],
  ["/a.jpg", { width: 300, height: 200, fit: "fill" }, "https://demo.sirv.com/a.jpg?w=300&h=200&scale.option=ignore"],
  ["/a.jpg", { rotate: 270, flip: true, flop: true }, "https://demo.sirv.com/a.jpg?rotate=-90&flip=true&flop=true"],
  ["/a.jpg", { rotate: 90 }, "https://demo.sirv.com/a.jpg?rotate=90"],
  ["/a.jpg", {}, "https://demo.sirv.com/a.jpg"],
  ["https://demo.sirv.com/b.png?x=1", { width: 100 }, "https://demo.sirv.com/b.png?x=1&w=100"],
]

test.each(rows)("sirv %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("sirv without options.origin throws for a local src", () => {
  expect(() => url("/a.jpg", { width: 1 }, {})).toThrow("image.providers.sirv.options.origin is required")
})
