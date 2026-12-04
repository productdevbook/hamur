import { expect, test } from "bun:test"
import { resolveOptions } from "./options.ts"

test("the defaults: prompt, no icons", () => {
  expect(resolveOptions(undefined)).toEqual({ registerType: "prompt", icons: false })
})

test("icons default to 192 and 512 with the apple icon", () => {
  expect(resolveOptions({ icons: { source: "app/icon.png" } }).icons).toEqual({
    source: "app/icon.png",
    sizes: [192, 512],
    apple: true,
  })
})

test("sizes are sorted and deduplicated", () => {
  expect(
    resolveOptions({ icons: { source: "a.png", sizes: [512, 96, 512], apple: false, maskable: "m.png" } }).icons,
  ).toEqual({ source: "a.png", maskable: "m.png", sizes: [96, 512], apple: false })
})

test.each([
  [{ registerType: "auto" }, 'pwa.registerType must be "prompt" or "autoUpdate" (got "auto")'],
  [{ icons: "icon.png" }, 'pwa.icons must be an object or false (got "icon.png")'],
  [
    { icons: { source: "a.png", sizes: [0] } },
    "pwa.icons.sizes must be a non-empty array of integers from 48 to 1024 (got [0])",
  ],
  [
    { icons: { source: "a.png", sizes: [] } },
    "pwa.icons.sizes must be a non-empty array of integers from 48 to 1024 (got [])",
  ],
  [
    { icons: { source: "a.png", sizes: [2048] } },
    "pwa.icons.sizes must be a non-empty array of integers from 48 to 1024 (got [2048])",
  ],
  [
    { icons: { source: "a.png", sizes: [64.5] } },
    "pwa.icons.sizes must be a non-empty array of integers from 48 to 1024 (got [64.5])",
  ],
  [{ icons: {} }, "pwa.icons.source must be a file path (got undefined)"],
  [{ icons: { source: "a.png", apple: "yes" } }, 'pwa.icons.apple must be a boolean (got "yes")'],
  [{ icons: { source: "a.png", maskable: true } }, "pwa.icons.maskable must be a file path (got true)"],
  [{ icons: { source: "a.png", flag: 1 } }, "pwa.icons.flag is not an option; use source, maskable, sizes, apple"],
])("%j fails with its message", (input, message) => {
  expect(() => resolveOptions(input as never)).toThrow(message)
})
