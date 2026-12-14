import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./aliyun.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://cdn.example.com" },
  baseURL = "/",
) => provider.getImage(src, { modifiers, options, baseURL })

// https://help.aliyun.com/zh/cdn/user-guide/image-editing (`image_process=resize,m_fill,w_100,h_100`, `quality,Q_90`, `format,webp`, `rotate,90`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/burger.jpeg", { width: 300 }, "https://cdn.example.com/burger.jpeg?image_process=resize,w_300"],
  ["/burger.jpeg", { height: 200 }, "https://cdn.example.com/burger.jpeg?image_process=resize,h_200"],
  [
    "/burger.jpeg",
    { width: 300, height: 200, fit: "cover" },
    "https://cdn.example.com/burger.jpeg?image_process=resize,m_fill,w_300,h_200",
  ],
  [
    "/burger.jpeg",
    { width: 300, height: 200, fit: "inside" },
    "https://cdn.example.com/burger.jpeg?image_process=resize,m_lfit,w_300,h_200",
  ],
  [
    "/burger.jpeg",
    { width: 300, height: 200, fit: "outside" },
    "https://cdn.example.com/burger.jpeg?image_process=resize,m_mfit,w_300,h_200",
  ],
  [
    "/burger.jpeg",
    { width: 300, height: 200, fit: "contain" },
    "https://cdn.example.com/burger.jpeg?image_process=resize,m_pad,w_300,h_200",
  ],
  [
    "/burger.jpeg",
    { width: 300, height: 200, fit: "fill" },
    "https://cdn.example.com/burger.jpeg?image_process=resize,m_fixed,w_300,h_200",
  ],
  [
    "/a/burger.jpeg",
    { width: 300, rotate: 90, quality: 80, format: "jpeg" },
    "https://cdn.example.com/a/burger.jpeg?image_process=resize,w_300/rotate,90/quality,Q_80/format,jpg",
  ],
  ["/burger.jpeg", { format: "webp" }, "https://cdn.example.com/burger.jpeg?image_process=format,webp"],
  ["/burger.jpeg", {}, "https://cdn.example.com/burger.jpeg"],
  ["https://example.com/a.jpg", { width: 300 }, "https://example.com/a.jpg"],
]

test.each(rows)("aliyun %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("aliyun reads a local src below the app's base URL", () => {
  expect(url("/app/burger.jpeg", { width: 300 }, undefined, "/app/")).toBe(
    "https://cdn.example.com/burger.jpeg?image_process=resize,w_300",
  )
})

test("aliyun needs options.origin", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.aliyun.options.origin is required")
})
