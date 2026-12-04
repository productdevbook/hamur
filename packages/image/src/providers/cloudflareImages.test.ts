import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./cloudflareImages.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { accountHash: "ZWd9g1K7eljCn_KDTu_MWA" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://developers.cloudflare.com/images/transform-images/transform-via-url/ (`https://imagedelivery.net/<ACCOUNT_HASH>/<IMAGE-ID>/<VARIANT-OR-OPTIONS>`, `width`, `height`, `fit=cover|contain|pad`, `quality`, `format=auto|avif|webp|jpeg`)
const id = "083eb7b2-5392-4565-b69e-aff66acddd00"
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  [`/${id}`, { width: 400 }, `https://imagedelivery.net/ZWd9g1K7eljCn_KDTu_MWA/${id}/width=400,format=auto`],
  [
    `/${id}`,
    { width: 400, height: 300, fit: "cover", quality: 80, format: "webp" },
    `https://imagedelivery.net/ZWd9g1K7eljCn_KDTu_MWA/${id}/width=400,height=300,fit=cover,quality=80,format=webp`,
  ],
  [
    `/${id}`,
    { width: 400, height: 300, fit: "inside", format: "avif" },
    `https://imagedelivery.net/ZWd9g1K7eljCn_KDTu_MWA/${id}/width=400,height=300,fit=contain,format=avif`,
  ],
  [
    `/${id}`,
    { width: 400, height: 300, fit: "contain", format: "jpeg" },
    `https://imagedelivery.net/ZWd9g1K7eljCn_KDTu_MWA/${id}/width=400,height=300,fit=pad,format=jpeg`,
  ],
  ["https://example.com/a.jpg", { width: 400 }, "https://example.com/a.jpg"],
]

test.each(rows)("cloudflareImages %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("cloudflareImages needs options.accountHash", () => {
  expect(() => url("/a", {}, {})).toThrow("image.providers.cloudflareImages.options.accountHash is required")
})
