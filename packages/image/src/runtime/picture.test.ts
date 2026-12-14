import { expect, test } from "bun:test"
import type { ImageMeta } from "hamur"
import { PICTURE_PRELOAD_LINK, PICTURE_SNIPPET, SNIPPET, testPictureAttributes } from "../adapters/test/support.ts"
import type { ImageProvider } from "../types.ts"
import { picturePreloadLink } from "./picture.ts"

const webpAndAvif: ImageProvider = {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: [],
  modifiers: [],
  getImage: (src, { modifiers }) =>
    `/x/${modifiers.width ?? "o"}/${src.replace(/^\//, "")}.${modifiers.format ?? "none"}`,
}

test("one webp source, and a png source keeps its own format in the img", () => {
  const { sources, img } = testPictureAttributes()({ ...SNIPPET, format: "webp" })
  expect(sources).toHaveLength(1)
  expect(sources[0]).toMatchObject({
    type: "image/webp",
    sizes: "(min-width: 768px) 50vw, (min-width: 640px) 100vw, 100vw",
  })
  expect(sources[0]!.srcset).toEndWith("a.png.webp 1200w")
  expect(img.srcset).toEndWith("a.png.png 1200w")
  expect(img).not.toHaveProperty("format")
  expect(img).not.toHaveProperty("legacyFormat")
})

test("the format default is image.format", () => {
  expect(testPictureAttributes()(SNIPPET).sources.map((s) => s.type)).toEqual(["image/webp"])
})

test("a source other than PNG gets jpeg, and legacyFormat overrides it", () => {
  const parts = testPictureAttributes()({ src: "/b.jpg?x=1", alt: "", width: 100, format: "webp" })
  expect(String(parts.img.src)).toEndWith("b.jpg.jpg")
  expect(
    String(testPictureAttributes()({ src: "/b.jpg", alt: "", width: 100, legacyFormat: "png" }).img.src),
  ).toEndWith("b.jpg.png")
})

test("a WebP or GIF source, by its name or its ImageMeta format, keeps its transparency in a png img", () => {
  const picture = testPictureAttributes({ rich: webpAndAvif })
  expect(String(picture({ src: "/c.webp", alt: "", width: 100, format: "avif", provider: "rich" }).img.src)).toBe(
    "/x/128/c.webp.png",
  )
  expect(String(picture({ src: "/c.GIF", alt: "", width: 100, format: "avif", provider: "rich" }).img.src)).toBe(
    "/x/128/c.GIF.png",
  )
  const meta: ImageMeta = { src: "/_hamur/c-1", width: 100, height: 100, format: "webp" }
  expect(String(picture({ src: meta, alt: "", width: 100, format: "avif", provider: "rich" }).img.src)).toBe(
    "/x/100/_hamur/c-1.png",
  )
  expect(String(picture({ src: { ...meta, format: "jpeg" }, alt: "", width: 100, provider: "rich" }).img.src)).toBe(
    "/x/100/_hamur/c-1.jpeg",
  )
})

test("the list keeps its order, drops the legacy format and the formats the provider cannot make", () => {
  const picture = testPictureAttributes({ rich: webpAndAvif })
  const types = (format: unknown) =>
    picture({ src: "/a.png", alt: "", width: 100, provider: "rich", format }).sources.map((s) => s.type)
  expect(types(["avif", "webp", "png"])).toEqual(["image/avif", "image/webp"])
  expect(testPictureAttributes()({ ...SNIPPET, format: ["avif", "webp"] }).sources.map((s) => s.type)).toEqual([
    "image/webp",
  ])
})

test("a provider with formats [] renders the img alone", () => {
  const parts = testPictureAttributes()({ ...SNIPPET, format: ["webp", "avif"], provider: "none" })
  expect(parts.sources).toEqual([])
  expect(parts.img).toMatchObject({ src: "/a.png", alt: "" })
})

test("a source that is not transformed renders the img alone", () => {
  const meta: ImageMeta = { src: "/anim.webp", width: 10, height: 10, format: "webp", animated: true }
  expect(testPictureAttributes()({ src: meta, alt: "", format: "webp" }).sources).toEqual([])
})

test("other props reach the img only", () => {
  const parts = testPictureAttributes()({ ...SNIPPET, format: "webp", class: "hero", fetchpriority: "high" })
  expect(parts.img).toMatchObject({ class: "hero", fetchpriority: "high" })
  expect(Object.keys(parts.sources[0]!)).toEqual(["type", "srcset", "sizes"])
})

test("the preload link of a picture is its first source with type, and the img when there is no source", () => {
  const attributes = testPictureAttributes()
  expect(picturePreloadLink(attributes({ ...PICTURE_SNIPPET, preload: true }))).toEqual({
    key: `image:${PICTURE_PRELOAD_LINK.href}`,
    ...PICTURE_PRELOAD_LINK,
  })
  expect(picturePreloadLink(attributes({ ...PICTURE_SNIPPET, provider: "none", preload: true }))).toMatchObject({
    rel: "preload",
    href: "/a.png",
    fetchpriority: "high",
  })
})
