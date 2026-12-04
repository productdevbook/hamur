import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { FontProvider } from "@hamur/fonts"
import { createFontSource, fontNotFound, parseFont, type FontScope } from "./fonts.ts"

const root = await mkdtemp(join(tmpdir(), "hamur-og-fonts-"))
afterAll(() => rm(root, { recursive: true, force: true }))
await mkdir(join(root, "public/fonts"), { recursive: true })
await writeFile(join(root, "public/fonts/Inter-700.woff2"), "inter-700-from-public")
await writeFile(join(root, "public/fonts/Inter-400.woff2"), "inter-400-from-public")
await writeFile(join(root, "public/fonts/Noto-Serif-400.ttf"), "noto-serif")

const FILES: Record<string, string> = {
  "https://fonts.test/inter-400.woff2": "inter-400-from-provider",
  "https://fonts.test/emoji-1.woff2": "emoji-1",
  "https://fonts.test/emoji-2.woff2": "emoji-2",
}
const fetched: string[] = []
const fetchFile = (async (input: string | URL | Request) => {
  const url = String(input)
  fetched.push(url)
  return url in FILES ? new Response(FILES[url]) : new Response("no", { status: 404 })
}) as typeof fetch

const asked: string[] = []
const provider: FontProvider = {
  name: "google",
  async resolveFont(family, options) {
    asked.push(`${family}:${options.weights.join(",")}`)
    if (family === "Inter" && options.weights[0] === "400")
      return {
        fonts: [
          {
            src: [{ url: "https://fonts.test/inter-400.woff2", format: "woff2" }],
            weight: "400",
            style: "normal",
            unicodeRange: "U+0000-00FF",
          },
        ],
      }
    if (family === "Noto Color Emoji") {
      return {
        fonts: [
          {
            src: [{ url: "https://fonts.test/emoji-1.woff2", format: "woff2" }],
            weight: "400",
            unicodeRange: "U+1F600-1F64F",
          },
          {
            src: [{ url: "https://fonts.test/emoji-2.woff2", format: "woff2" }],
            weight: "400",
            unicodeRange: "U+2600-26FF",
          },
        ],
      }
    }
    return undefined
  },
}

const scope = (over: Partial<FontScope> = {}): FontScope => ({
  publicDirs: [join(root, "public")],
  cacheDir: join(root, "cache"),
  providers: async () => ({ google: provider }),
  fetch: fetchFile,
  ...over,
})
const b64 = (text: string) => Buffer.from(text).toString("base64")

test('"Inter:400" is a family and a weight', () => {
  expect(parseFont("Inter:400")).toEqual({ family: "Inter", weight: "400" })
  expect(parseFont("Noto Sans:700")).toEqual({ family: "Noto Sans", weight: "700" })
})

test("a provider answers before public/fonts/, and the file is inlined as a data: URL", async () => {
  const data = await createFontSource(["Inter:400"], false, scope()).base()
  expect(data.families).toEqual(["Inter"])
  expect(data.css).toBe(
    `@font-face{font-family:"Inter";src:url(data:font/woff2;base64,${b64("inter-400-from-provider")}) format("woff2");font-weight:400;font-style:normal;unicode-range:U+0000-00FF;font-display:block}`,
  )
})

test("a font no provider has comes from public/fonts/, whatever the case and spaces of the family", async () => {
  const data = await createFontSource(["Inter:700", "noto serif:400"], false, scope()).base()
  expect(data.css).toContain(
    `url(data:font/woff2;base64,${b64("inter-700-from-public")}) format("woff2");font-weight:700`,
  )
  expect(data.css).toContain(`url(data:font/ttf;base64,${b64("noto-serif")}) format("truetype");font-weight:400`)
})

test("without @hamur/fonts only public/fonts/ is read, and a provider that throws is skipped", async () => {
  const without = await createFontSource(["Inter:400"], false, scope({ providers: async () => undefined })).base()
  expect(without.css).toContain(b64("inter-400-from-public"))
  const failing: FontProvider = { name: "google", resolveFont: async () => Promise.reject(new Error("offline")) }
  const skipped = await createFontSource(
    ["Inter:400"],
    false,
    scope({ providers: async () => ({ google: failing }) }),
  ).base()
  expect(skipped.css).toContain(b64("inter-400-from-public"))
})

test("a font found nowhere fails with its message", async () => {
  expect(fontNotFound("Inter:400")).toBe(
    'og-image: font "Inter:400" not found in @hamur/fonts providers or public/fonts/',
  )
  await expect(createFontSource(["Missing:400"], false, scope()).base()).rejects.toThrow(
    'og-image: font "Missing:400" not found in @hamur/fonts providers or public/fonts/',
  )
  await expect(
    createFontSource(["Missing:400"], false, scope({ providers: async () => undefined })).base(),
  ).rejects.toThrow('og-image: font "Missing:400" not found in @hamur/fonts providers or public/fonts/')
})

test("a downloaded file is kept in the cache dir and read from it the next time", async () => {
  fetched.length = 0
  await createFontSource(["Inter:400"], false, scope({ cacheDir: join(root, "cache-a") })).base()
  await createFontSource(["Inter:400"], false, scope({ cacheDir: join(root, "cache-a") })).base()
  expect(fetched.filter((url) => url === "https://fonts.test/inter-400.woff2")).toHaveLength(1)
})

test("a download that fails names the font and the status", async () => {
  const broken: FontProvider = {
    name: "google",
    resolveFont: async () => ({
      fonts: [{ src: [{ url: "https://fonts.test/gone.woff2", format: "woff2" }], weight: "400" }],
    }),
  }
  await expect(
    createFontSource(["Gone:400"], false, scope({ providers: async () => ({ google: broken }) })).base(),
  ).rejects.toThrow('og-image: font "Gone:400": could not download https://fonts.test/gone.woff2: 404')
})

test("emoji: apply adds only the faces whose range covers the template's emoji, and nothing for plain text", async () => {
  fetched.length = 0
  const source = createFontSource([], "noto", scope({ cacheDir: join(root, "cache-b") }))
  expect(await source.apply("<p>plain</p>")).toBe("<p>plain</p>")
  expect(fetched).toEqual([])
  const html = await source.apply("<p>Hi 😀</p>")
  expect(html).toContain(`font-family:"Noto Color Emoji";src:url(data:font/woff2;base64,${b64("emoji-1")})`)
  expect(html).not.toContain(b64("emoji-2"))
  expect(fetched).toEqual(["https://fonts.test/emoji-1.woff2"])
})

test("emoji: false adds none, and allEmoji gives every face for a server bundle", async () => {
  expect(await createFontSource([], false, scope()).apply("<p>😀</p>")).toBe("<p>😀</p>")
  expect(await createFontSource([], false, scope()).allEmoji()).toEqual([])
  const all = await createFontSource([], "noto", scope({ cacheDir: join(root, "cache-c") })).allEmoji()
  expect(all.map((face) => face.range)).toEqual(["U+1F600-1F64F", "U+2600-26FF"])
})

test("the fonts of ogImage.fonts come first in the HTML, then the emoji faces", async () => {
  const html = await createFontSource(["Inter:400"], "noto", scope({ cacheDir: join(root, "cache-d") })).apply(
    "<p>😀</p>",
  )
  expect(html.indexOf('font-family:"Inter"')).toBeLessThan(html.indexOf('font-family:"Noto Color Emoji"'))
  expect(html).toEndWith("<p>😀</p>")
})
