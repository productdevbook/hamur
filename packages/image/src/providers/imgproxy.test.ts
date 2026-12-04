import { expect, test } from "bun:test"
import { resolveOptions, type ResolveEnvironment } from "../options.ts"
import type { ImageModifiers } from "../types.ts"
import provider from "./imgproxy.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://imgproxy.example.com" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://docs.imgproxy.net/usage/processing (`/%signature/%processing_options/plain/%source_url`, any signature when signing is off, `rs:`, `w:`, `q:`, `f:`, `rot:`, `%`, `?` and `@` escaped in the source) and https://docs.imgproxy.net/image_sources/local_files (`local:///<path>`)
const base = "https://imgproxy.example.com/insecure"
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["https://example.com/image.jpg", { width: 300 }, `${base}/w:300/plain/https://example.com/image.jpg`],
  [
    "https://example.com/image.jpg",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    `${base}/rs:fill:300:200/q:80/f:webp/plain/https://example.com/image.jpg`,
  ],
  [
    "https://example.com/image.jpg",
    { width: 300, height: 200, fit: "inside", format: "jpeg" },
    `${base}/rs:fit:300:200/f:jpg/plain/https://example.com/image.jpg`,
  ],
  [
    "https://example.com/image.jpg",
    { width: 300, height: 200, fit: "fill", rotate: 90 },
    `${base}/rs:force:300:200/rot:90/plain/https://example.com/image.jpg`,
  ],
  ["https://example.com/image.jpg", {}, `${base}/plain/https://example.com/image.jpg`],
  ["https://example.com/image.jpg?v=1", { width: 300 }, `${base}/w:300/plain/https://example.com/image.jpg%3Fv=1`],
  ["https://example.com/a@b.jpg", { width: 300 }, `${base}/w:300/plain/https://example.com/a%40b.jpg`],
  ["/images/a.jpg", { width: 300 }, `${base}/w:300/plain/local:///images/a.jpg`],
]

test.each(rows)("imgproxy %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("imgproxy needs options.origin", () => {
  expect(() => url("/a.jpg", {}, {})).toThrow("image.providers.imgproxy.options.origin is required")
})

test("a key, secret or salt option fails at load: signed URLs would ship the key to every browser", () => {
  const env: ResolveEnvironment = { rootDir: "/app", publicDirs: ["/app/public"], exists: () => true }
  for (const name of ["key", "secret", "salt"]) {
    expect(() =>
      resolveOptions(
        { providers: { imgproxy: { options: { origin: "https://imgproxy.example.com", [name]: "00ff" } } } },
        env,
      ),
    ).toThrow(`image.providers.imgproxy.options.${name} would be sent to every browser; signed URLs are not supported`)
  }
})
