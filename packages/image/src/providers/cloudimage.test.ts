import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./cloudimage.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { token: "demo", apiVersion: "v7", source: "https://sample.li" },
  baseURL = "/",
) => provider.getImage(src, { modifiers, options, baseURL })

// https://docs.cloudimage.io/go/cloudimage-documentation-v7/en/introduction (`w`, `h`, `func=crop|fit|bound|boundmin`, `q`, `force_format`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/blueberries.jpg", { width: 300 }, "https://demo.cloudimg.io/v7/https://sample.li/blueberries.jpg?w=300"],
  [
    "/blueberries.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    "https://demo.cloudimg.io/v7/https://sample.li/blueberries.jpg?w=300&h=200&func=crop&q=80&force_format=webp",
  ],
  [
    "/blueberries.jpg",
    { width: 300, height: 200, fit: "contain", format: "jpeg" },
    "https://demo.cloudimg.io/v7/https://sample.li/blueberries.jpg?w=300&h=200&func=fit&force_format=jpeg",
  ],
  [
    "/blueberries.jpg",
    { width: 300, height: 200, fit: "inside" },
    "https://demo.cloudimg.io/v7/https://sample.li/blueberries.jpg?w=300&h=200&func=bound",
  ],
  [
    "/blueberries.jpg",
    { width: 300, height: 200, fit: "outside" },
    "https://demo.cloudimg.io/v7/https://sample.li/blueberries.jpg?w=300&h=200&func=boundmin",
  ],
  [
    "/blueberries.jpg",
    { width: 300, height: 200, fit: "fill" },
    "https://demo.cloudimg.io/v7/https://sample.li/blueberries.jpg?w=300&h=200",
  ],
  [
    "/blueberries.jpg",
    { width: 300, fit: "cover" },
    "https://demo.cloudimg.io/v7/https://sample.li/blueberries.jpg?w=300",
  ],
  ["https://example.com/a.jpg", { width: 300 }, "https://demo.cloudimg.io/v7/https://example.com/a.jpg?w=300"],
]

test.each(rows)("cloudimage %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("cloudimage without apiVersion has no version segment, and takes a storage alias as the source", () => {
  expect(url("/a.jpg", { width: 10 }, { token: "abc", source: "_sl_" })).toBe("https://abc.cloudimg.io/_sl_/a.jpg?w=10")
})

test("cloudimage options.origin replaces the token's host", () => {
  expect(url("/a.jpg", { width: 10 }, { origin: "https://img.example.com/v7/", source: "sample.li" })).toBe(
    "https://img.example.com/v7/sample.li/a.jpg?w=10",
  )
})

test("cloudimage needs a token or options.origin, and options.source for a local src", () => {
  expect(() => url("/a.jpg", {}, { source: "x" })).toThrow("image.providers.cloudimage.options.token is required")
  expect(() => url("/a.jpg", {}, { token: "demo" })).toThrow("image.providers.cloudimage.options.source is required")
})
