import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./sanity.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = { projectId: "zp7mbokg" }) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://www.sanity.io/docs/image-urls (`w`, `h`, `fit=clip|crop|fill|scale`, `fm=jpg|pjpg|png|webp`, `q`, `auto=format`, `or=90`, `flip=hv`)
const file = "Tb9Ew8CXIwaY6R1kjMvI0uRR-2000x3000.jpg"
const base = `https://cdn.sanity.io/images/zp7mbokg/production/${file}`
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [`/${file}`, { width: 500 }, `${base}?w=500&auto=format`],
  [
    `/${file}`,
    { width: 500, height: 500, fit: "cover", format: "webp", quality: 80 },
    `${base}?w=500&h=500&fit=crop&fm=webp&q=80`,
  ],
  [`/${file}`, { width: 500, height: 500, fit: "inside", format: "jpeg" }, `${base}?w=500&h=500&fit=clip&fm=jpg`],
  [`/${file}`, { width: 500, height: 500, fit: "contain" }, `${base}?w=500&h=500&fit=fill&auto=format`],
  [
    `/${file}`,
    { width: 500, height: 500, fit: "fill", rotate: 90, flip: true, flop: true },
    `${base}?w=500&h=500&fit=scale&auto=format&or=90&flip=hv`,
  ],
  [`https://cdn.sanity.io/images/zp7mbokg/production/${file}`, { width: 500 }, `${base}?w=500&auto=format`],
]

test.each(rows)("sanity %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("sanity takes options.dataset and needs options.projectId", () => {
  expect(url("/a.jpg", { width: 100 }, { projectId: "p", dataset: "staging" })).toBe(
    "https://cdn.sanity.io/images/p/staging/a.jpg?w=100&auto=format",
  )
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.sanity.options.projectId is required")
})
