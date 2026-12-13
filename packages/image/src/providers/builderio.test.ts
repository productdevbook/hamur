import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./builderio.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}, baseURL = "/") =>
  provider.getImage(src, { modifiers, options, baseURL })

// https://www.builder.io/c/docs/image-api (`width`, `height`, `format`, `quality`, `fit`; `fit` takes effect with `format=webp`)
const asset = "https://cdn.builder.io/api/v1/image/assets/YJIGb4i01jvw0SRdL5Bt/869bfbaec9c64415ae68235d9b7b1425"
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [asset, { width: 300 }, `${asset}?width=300`],
  [asset, { width: 300, height: 200, quality: 90 }, `${asset}?width=300&height=200&quality=90`],
  [
    asset,
    { width: 300, height: 200, fit: "contain", format: "webp" },
    `${asset}?width=300&height=200&format=webp&fit=contain`,
  ],
  [asset, { width: 300, height: 200, fit: "cover", format: "png" }, `${asset}?width=300&height=200&format=png`],
  [asset, { width: 300, format: "jpeg" }, `${asset}?width=300&format=jpg`],
  [`${asset}?apiKey=k`, { width: 300 }, `${asset}?apiKey=k&width=300`],
  ["/api/v1/image/assets/abc/def", { width: 300 }, "https://cdn.builder.io/api/v1/image/assets/abc/def?width=300"],
]

test.each(rows)("builderio %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("builderio takes options.origin", () => {
  expect(url("/a/b", { width: 10 }, { origin: "https://cdn.example.com/" })).toBe(
    "https://cdn.example.com/a/b?width=10",
  )
})
