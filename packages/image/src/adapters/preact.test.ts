import { expect, test } from "bun:test"
import { Fragment, h } from "preact"
import { createHead, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { render } from "../../../adapter-preact/src/runtime/server.ts"
import { createImg } from "./preact-img.ts"
import { createPicture } from "./preact-picture.ts"
import {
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

async function html(component: () => unknown, head: unknown = {}): Promise<string> {
  const context = {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head,
    app: {},
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  return String((await render(context)).body)
}

test("the conformance snippet renders the attribute string of the other libraries", async () => {
  expect(await html(() => h(Img, SNIPPET))).toBe(`<img ${BARE_ATTRIBUTES}/>`)
})

test("sizes as an object renders as its string form", async () => {
  expect(await html(() => h(Img, { ...SNIPPET, sizes: { sm: "100vw", md: "50vw" } }))).toBe(`<img ${BARE_ATTRIBUTES}/>`)
})

test("fetchpriority and class are passed through", async () => {
  const out = await html(() => h(Img, { ...SNIPPET, fetchpriority: "high", class: "hero" }))
  expect(out).toContain(' fetchpriority="high"')
  expect(out).toContain(' class="hero"')
})

test("Picture renders one webp <source> and the img in the format of a PNG source", async () => {
  expect(canonical(await html(() => h(Picture, PICTURE_SNIPPET)))).toBe(PICTURE)
})

test("Picture renders the img alone for a provider with no formats", async () => {
  expect(canonical(await html(() => h(Picture, { ...PICTURE_SNIPPET, provider: "none", class: "hero" })))).toBe(
    '<img src="/a.png" width="300" height="200" alt="" loading="lazy" decoding="async" class="hero">',
  )
})

test("onLoad and onError are listeners: they do not appear in the markup", async () => {
  expect(await html(() => h(Img, { ...SNIPPET, onLoad: () => {}, onError: () => {} }))).toBe(
    `<img ${BARE_ATTRIBUTES}/>`,
  )
})

test("a function child renders the app's markup from the computed src, before it loads", async () => {
  const out = await html(() =>
    h(Img, {
      ...SNIPPET,
      children: ({ src, isLoaded }) => h("div", { "data-src": src, "data-loaded": String(isLoaded) }),
    }),
  )
  expect(out).toBe(`<div data-src="${SRC}" data-loaded="false"></div>`)
})

test("imgAttrs spread on the app's own <img> gives the same markup as Img", async () => {
  expect(await html(() => h(Img, { ...SNIPPET, children: ({ imgAttrs }) => h("img", imgAttrs) }))).toBe(
    `<img ${BARE_ATTRIBUTES}/>`,
  )
})

test("preload makes the img eager and high and pushes one preload link, also for two Img of one src", async () => {
  const head = createHead()
  expect(await html(() => h(Img, { ...SNIPPET, preload: true }), head)).toBe(`<img ${PRELOAD_BARE_ATTRIBUTES}/>`)
  expect(preloadLink(head.render().head)).toMatchObject(PRELOAD_LINK)
  const twice = createHead()
  await html(
    () => h(Fragment, null, h(Img, { ...SNIPPET, preload: true }), h(Img, { ...SNIPPET, preload: true })),
    twice,
  )
  expect(preloadLink(twice.render().head)).toMatchObject(PRELOAD_LINK)
})

test("Picture with preload preloads its first source with type", async () => {
  const head = createHead()
  await html(() => h(Picture, { ...PICTURE_SNIPPET, preload: true }), head)
  expect(preloadLink(head.render().head)).toMatchObject(PICTURE_PRELOAD_LINK)
})
