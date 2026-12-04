import { expect, test } from "bun:test"
import type { AssetRow } from "../dev/assets.ts"
import { assetDetail, filterAssets, formatBytes } from "./assets.ts"

const rows: AssetRow[] = [
  { url: "/logo.png", file: "public/logo.png", bytes: 2048, type: "image", width: 64, height: 32 },
  { url: "/fonts/Inter.woff2", file: "public/fonts/Inter.woff2", bytes: 3 * 1024 * 1024, type: "font" },
  { url: "/robots.txt", file: "public/robots.txt", bytes: 12, type: "text" },
]

test("a card shows the size and, for an image, its dimensions", () => {
  expect(formatBytes(12)).toBe("12 B")
  expect(formatBytes(1536)).toBe("1.5 KB")
  expect(formatBytes(3 * 1024 * 1024)).toBe("3.0 MB")
  expect(assetDetail(rows[0]!)).toBe("2.0 KB · 64×32")
  expect(assetDetail(rows[2]!)).toBe("12 B")
})

test("the filter keeps one type and the URLs holding the text, ignoring case", () => {
  expect(filterAssets(rows, "all", "").map(({ url }) => url)).toEqual([
    "/logo.png",
    "/fonts/Inter.woff2",
    "/robots.txt",
  ])
  expect(filterAssets(rows, "font", "").map(({ url }) => url)).toEqual(["/fonts/Inter.woff2"])
  expect(filterAssets(rows, "all", " INTER ").map(({ url }) => url)).toEqual(["/fonts/Inter.woff2"])
  expect(filterAssets(rows, "image", "robots")).toEqual([])
})
