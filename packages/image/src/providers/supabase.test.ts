import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./supabase.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://abc.supabase.co" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://supabase.com/docs/guides/storage/serving/image-transformations (`/storage/v1/render/image/public/<bucket>/<path>`, `width`, `height`, `resize=cover|contain|fill`, `quality` 20 to 100, `format=origin` opts out of WebP)
const render = "https://abc.supabase.co/storage/v1/render/image/public"
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/avatars/folder/avatar1.png", { width: 800 }, `${render}/avatars/folder/avatar1.png?width=800`],
  [
    "/avatars/folder/avatar1.png",
    { width: 800, height: 300, fit: "cover", quality: 75 },
    `${render}/avatars/folder/avatar1.png?width=800&height=300&resize=cover&quality=75`,
  ],
  [
    "/avatars/folder/avatar1.png",
    { width: 800, height: 300, fit: "inside" },
    `${render}/avatars/folder/avatar1.png?width=800&height=300&resize=contain`,
  ],
  [
    "/avatars/folder/avatar1.png",
    { width: 800, height: 300, fit: "fill" },
    `${render}/avatars/folder/avatar1.png?width=800&height=300&resize=fill`,
  ],
  [
    "https://abc.supabase.co/storage/v1/object/public/avatars/a.png",
    { width: 100 },
    `${render}/avatars/a.png?width=100`,
  ],
]

test.each(rows)("supabase %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("supabase needs options.origin for a local src", () => {
  expect(() => url("/a/b.png", {}, {})).toThrow("image.providers.supabase.options.origin is required")
})
