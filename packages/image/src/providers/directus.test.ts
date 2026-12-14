import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./directus.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "http://localhost:8055" },
  baseURL = "/",
) => provider.getImage(src, { modifiers, options, baseURL })

// Directus asset transforms: `width`, `height`, `fit`, `format` (`jpg`), `quality`, `withoutEnlargement`, `key` and `transforms` (a JSON array of Sharp operations)
const id = "ad514db1-eb90-4523-8183-46781437e7ee"
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [id, { width: 200 }, `http://localhost:8055/assets/${id}?width=200`],
  [
    `/${id}`,
    { width: 200, height: 512, fit: "inside", format: "jpeg", quality: 20 },
    `http://localhost:8055/assets/${id}?width=200&height=512&fit=inside&format=jpg&quality=20`,
  ],
  [id, { width: 200, height: 100, fit: "fill" }, `http://localhost:8055/assets/${id}?width=200&height=100`],
  [id, { width: 200, format: "avif" }, `http://localhost:8055/assets/${id}?width=200&format=avif`],
  [
    id,
    { width: 200, withoutEnlargement: true },
    `http://localhost:8055/assets/${id}?width=200&withoutEnlargement=true`,
  ],
  [
    id,
    { rotate: 90, flip: true, flop: true },
    `http://localhost:8055/assets/${id}?transforms=${encodeURIComponent('[["rotate",90],["flip"],["flop"]]')}`,
  ],
  [
    id,
    { width: 200, rotate: 180, transforms: '[["blur",4],["negate"]]' },
    `http://localhost:8055/assets/${id}?width=200&transforms=${encodeURIComponent('[["rotate",180],["blur",4],["negate"]]')}`,
  ],
  [id, { width: 200, key: "system-large-cover" }, `http://localhost:8055/assets/${id}?key=system-large-cover`],
  ["https://example.com/assets/x", { width: 200 }, "https://example.com/assets/x?width=200"],
]

test.each(rows)("directus %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("directus needs options.origin", () => {
  expect(() => url(id, {}, {})).toThrow("image.providers.directus.options.origin is required")
})
