import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./unsplash.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}) =>
  provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://unsplash.com/documentation#dynamically-resizable-images (`w`, `h`, `fit`, `fm`, `q`, `auto=format`; the rest is imgix's)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/photo-1506905925346", { width: 400 }, "https://images.unsplash.com/photo-1506905925346?w=400&auto=format"],
  [
    "/photo-1506905925346",
    { width: 400, height: 300, fit: "cover", format: "webp", quality: 70 },
    "https://images.unsplash.com/photo-1506905925346?w=400&h=300&fit=crop&fm=webp&q=70",
  ],
  [
    "/photo-1506905925346",
    { width: 400, height: 300, fit: "inside", format: "jpeg" },
    "https://images.unsplash.com/photo-1506905925346?w=400&h=300&fit=clip&fm=jpg",
  ],
  [
    "https://images.unsplash.com/photo-1506905925346?ixid=abc&w=1080&q=80&fm=jpg",
    { width: 400 },
    "https://images.unsplash.com/photo-1506905925346?ixid=abc&w=400&auto=format",
  ],
  ["/photo-1506905925346", {}, "https://images.unsplash.com/photo-1506905925346?auto=format"],
]

test.each(rows)("unsplash %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("unsplash takes another origin", () => {
  expect(url("/p.jpg", { width: 10 }, { origin: "https://img.example.com/" })).toBe(
    "https://img.example.com/p.jpg?w=10&auto=format",
  )
})
