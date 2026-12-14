import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./github.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}, baseURL = "/") =>
  provider.getImage(src, { modifiers, options, baseURL })

// GitHub avatars: `https://avatars.githubusercontent.com/<user>?v=4&s=<size>`, a size from 1 to 460
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["nuxt", { width: 50, height: 50 }, "https://avatars.githubusercontent.com/nuxt?v=4&s=50"],
  ["/unjs", { width: 512 }, "https://avatars.githubusercontent.com/unjs?v=4&s=460"],
  ["npm", {}, "https://avatars.githubusercontent.com/npm?v=4&s=460"],
  ["npm", { height: 120, width: 80 }, "https://avatars.githubusercontent.com/npm?v=4&s=120"],
  ["npm", { width: 64, format: "webp", quality: 50 }, "https://avatars.githubusercontent.com/npm?v=4&s=64"],
  ["https://example.com/a.png", { width: 64 }, "https://example.com/a.png"],
]

test.each(rows)("github %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("github takes options.origin", () => {
  expect(url("octo", { width: 40 }, { origin: "https://ghe.example.com/avatars/" })).toBe(
    "https://ghe.example.com/avatars/octo?v=4&s=40",
  )
})
