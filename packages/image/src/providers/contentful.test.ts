import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./contentful.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://www.contentful.com/developers/docs/references/images-api/ (`w`, `h`, `fit=pad|fill|scale`, `fm=webp|avif|jpg|png`, `q`; the page gives `fm=jpg&q=50`)
const asset = "yadj1kx9rmg0/wtrHxeu3zEoEce2MokCSi/cf6f68efdcf625fdc060607df0f3baef/quwowooybuqbl6ntboz3.jpg"
const base = `https://images.ctfassets.net/${asset}`
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [`/${asset}`, { width: 300 }, `${base}?w=300`],
  [
    `/${asset}`,
    { width: 300, height: 200, fit: "cover", format: "jpeg", quality: 50 },
    `${base}?w=300&h=200&fit=fill&fm=jpg&q=50`,
  ],
  [`/${asset}`, { width: 300, height: 200, fit: "contain", format: "webp" }, `${base}?w=300&h=200&fit=pad&fm=webp`],
  [`/${asset}`, { width: 300, height: 200, fit: "fill", format: "png" }, `${base}?w=300&h=200&fit=scale&fm=png`],
  [`/${asset}`, { format: "avif" }, `${base}?fm=avif`],
  [`/${asset}`, {}, base],
  [`https://images.ctfassets.net/${asset}`, { width: 300 }, `${base}?w=300`],
]

test.each(rows)("contentful %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})
