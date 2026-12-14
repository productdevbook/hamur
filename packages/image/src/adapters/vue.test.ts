import { expect, test } from "bun:test"
import { createSSRApp, h, type Component } from "vue"
import { renderToString } from "vue/server-renderer"
import { createHead } from "hamur/adapter"
import { HeadKey } from "../../../adapter-vue/src/context.ts"
import { createImg } from "./vue-img.ts"
import { createPicture } from "./vue-picture.ts"
import {
  ATTRIBUTES,
  BARE_ATTRIBUTES,
  canonical,
  PICTURE,
  PICTURE_PRELOAD_LINK,
  preloadLink,
  PRELOAD_BARE_ATTRIBUTES,
  PRELOAD_LINK,
  PICTURE_SNIPPET,
  SNIPPET,
  SRC,
  testImgAttributes,
  testPictureAttributes,
} from "./test/support.ts"

const Img = createImg(testImgAttributes())
const Picture = createPicture(testPictureAttributes())

const html = (props: Record<string, any>, component: unknown = Img): Promise<string> =>
  renderToString(createSSRApp({ render: () => h(component as Component, props) }))

test("the conformance snippet renders the attribute string of the other libraries", async () => {
  expect(await html(SNIPPET)).toBe(`<img ${BARE_ATTRIBUTES}>`)
})

test("sizes as an object renders as its string form", async () => {
  expect(await html({ ...SNIPPET, sizes: { sm: "100vw", md: "50vw" } })).toBe(`<img ${BARE_ATTRIBUTES}>`)
})

test("a template's string width, fetchpriority and class fall through", async () => {
  const out = await html({ ...SNIPPET, width: "300", fetchpriority: "high", class: "hero" })
  expect(out).toContain(' width="300" height="200"')
  expect(out).toContain(' fetchpriority="high"')
  expect(out).toContain(' class="hero"')
})

test("Picture renders one webp <source> and the img in the format of a PNG source", async () => {
  expect(canonical(await html(PICTURE_SNIPPET, Picture))).toBe(PICTURE)
})

test("Picture puts class on the img, and renders the img alone for a provider with no formats", async () => {
  expect(canonical(await html({ ...PICTURE_SNIPPET, class: "hero" }, Picture))).toBe(
    PICTURE.replace('decoding="async">', 'decoding="async" class="hero">'),
  )
  expect(canonical(await html({ ...PICTURE_SNIPPET, provider: "none" }, Picture))).toBe(
    '<img src="/a.png" width="300" height="200" alt="" loading="lazy" decoding="async">',
  )
})

test("onLoad and onError listeners do not appear in the markup", async () => {
  expect(await html({ ...SNIPPET, onLoad: () => {}, onError: () => {} })).toBe(`<img ${BARE_ATTRIBUTES}>`)
})

test("the custom prop renders the app's markup from the computed src, before it loads", async () => {
  const custom = ({ src, isLoaded }: { src: string; isLoaded: boolean }) =>
    h("div", { "data-src": src, "data-loaded": String(isLoaded) })
  expect(await html({ ...SNIPPET, custom })).toBe(`<div data-src="${SRC}" data-loaded="false"></div>`)
})

test("the default scoped slot gets the same state, and its imgAttrs spread on an <img> gives the markup of Img", async () => {
  const withSlot = (slot: (state: any) => unknown) =>
    renderToString(createSSRApp({ render: () => h(Img as Component, SNIPPET, { default: slot }) }))
  expect(canonical(await withSlot(({ src }) => h("div", { "data-src": src })))).toBe(`<div data-src="${SRC}"></div>`)
  expect(canonical(await withSlot(({ imgAttrs }) => h("img", imgAttrs)))).toBe(`<img ${ATTRIBUTES}>`)
})

function withHead(render: () => unknown): { head: ReturnType<typeof createHead>; out: Promise<string> } {
  const head = createHead()
  const app = createSSRApp({ render: render as never })
  app.provide(HeadKey, head)
  return { head, out: renderToString(app) }
}

test("preload makes the img eager and high and pushes one preload link, also for two Img of one src", async () => {
  const one = withHead(() => h(Img as Component, { ...SNIPPET, preload: true }))
  expect(await one.out).toBe(`<img ${PRELOAD_BARE_ATTRIBUTES}>`)
  expect(preloadLink(one.head.render().head)).toMatchObject(PRELOAD_LINK)
  const two = withHead(() => [
    h(Img as Component, { ...SNIPPET, preload: true }),
    h(Img as Component, { ...SNIPPET, preload: true }),
  ])
  await two.out
  expect(preloadLink(two.head.render().head)).toMatchObject(PRELOAD_LINK)
})

test("a template's bare preload attribute counts, and Picture preloads its first source with type", async () => {
  const bare = withHead(() => h(Img as Component, { ...SNIPPET, preload: "" }))
  await bare.out
  expect(preloadLink(bare.head.render().head)).toMatchObject(PRELOAD_LINK)
  const picture = withHead(() => h(Picture as Component, { ...PICTURE_SNIPPET, preload: true }))
  await picture.out
  expect(preloadLink(picture.head.render().head)).toMatchObject(PICTURE_PRELOAD_LINK)
})
