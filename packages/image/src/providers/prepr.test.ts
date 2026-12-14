import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./prepr.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = { projectName: "demo" }) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://docs.prepr.io/reference/rest/v1/assets-resizing (`https://<project>.stream.prepr.io/w_232,h_232/<file>`, `w`, `h`, `q`, `c`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/371apne44zy3.jpg", {}, "https://demo.stream.prepr.io/371apne44zy3.jpg"],
  ["/371apne44zy3.jpg", { width: 232 }, "https://demo.stream.prepr.io/w_232/371apne44zy3.jpg"],
  [
    "/371apne44zy3.jpg",
    { width: 232, height: 200, fit: "cover", quality: 80 },
    "https://demo.stream.prepr.io/w_232,h_200,c_centre,q_80/371apne44zy3.jpg",
  ],
  [
    "https://demo.stream.prepr.io/371apne44zy3.jpg",
    { width: 232 },
    "https://demo.stream.prepr.io/w_232/371apne44zy3.jpg",
  ],
  ["https://example.com/a.jpg", { width: 232 }, "https://example.com/a.jpg"],
]

test.each(rows)("prepr %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("prepr needs options.projectName for a local src", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.prepr.options.projectName is required")
})
