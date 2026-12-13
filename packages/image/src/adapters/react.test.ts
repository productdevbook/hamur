import { expect, test } from "bun:test"
import { createElement, createRef, Fragment } from "react"
import { createHead, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { render } from "../../../adapter-react/src/runtime/server.ts"
import { createImg } from "./react-img.ts"
import { createPicture } from "./react-picture.ts"
import {
  ATTRIBUTES,
  canonical,
  PICTURE,
  PICTURE_PRELOAD_LINK,
  preloadLink,
  PRELOAD_ATTRIBUTES,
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
  const { body } = await render(context)
  return String(body).replace(/<!-- -->/g, "")
}

test("the conformance snippet renders the attribute string of the other libraries", async () => {
  expect((await html(() => createElement(Img, SNIPPET))).toLowerCase()).toBe(`<img ${ATTRIBUTES}/>`)
})

test("sizes as an object renders as its string form", async () => {
  expect((await html(() => createElement(Img, { ...SNIPPET, sizes: { sm: "100vw", md: "50vw" } }))).toLowerCase()).toBe(
    `<img ${ATTRIBUTES}/>`,
  )
})

test("fetchPriority and className are passed through", async () => {
  const out = (
    await html(() => createElement(Img, { ...SNIPPET, fetchPriority: "high", className: "hero" }))
  ).toLowerCase()
  expect(out).toContain(' fetchpriority="high"')
  expect(out).toContain(' class="hero"')
})

test("Picture renders one webp <source> and the img in the format of a PNG source", async () => {
  expect(canonical(await html(() => createElement(Picture, PICTURE_SNIPPET))).toLowerCase()).toBe(PICTURE)
})

test("Picture renders the img alone for a provider with no formats", async () => {
  expect(
    canonical(
      await html(() => createElement(Picture, { ...PICTURE_SNIPPET, provider: "none", className: "hero" })),
    ).toLowerCase(),
  ).toBe('<img src="/a.png" width="300" height="200" alt="" loading="lazy" decoding="async" class="hero">')
})

test("onLoad and onError are listeners: they do not appear in the markup", async () => {
  expect(
    (await html(() => createElement(Img, { ...SNIPPET, onLoad: () => {}, onError: () => {} }))).toLowerCase(),
  ).toBe(`<img ${ATTRIBUTES}/>`)
})

test("a function child renders the app's markup from the computed src, before it loads", async () => {
  const out = await html(() =>
    createElement(Img, {
      ...SNIPPET,
      children: ({ src, isLoaded }) => createElement("div", { "data-src": src, "data-loaded": String(isLoaded) }),
    }),
  )
  expect(out).toBe(`<div data-src="${SRC}" data-loaded="false"></div>`)
})

test("imgAttrs spread on the app's own <img> gives the same markup as Img", async () => {
  const out = await html(() =>
    createElement(Img, { ...SNIPPET, children: ({ imgAttrs }) => createElement("img", imgAttrs) }),
  )
  expect(out.toLowerCase()).toBe(`<img ${ATTRIBUTES}/>`)
})

test("preload makes the img eager and high and pushes one preload link, also for two Img of one src", async () => {
  const head = createHead()
  expect((await html(() => createElement(Img, { ...SNIPPET, preload: true }), head)).toLowerCase()).toBe(
    `<img ${PRELOAD_ATTRIBUTES}/>`,
  )
  expect(preloadLink(head.render().head)).toMatchObject(PRELOAD_LINK)
  const twice = createHead()
  await html(
    () =>
      createElement(
        Fragment,
        null,
        createElement(Img, { ...SNIPPET, preload: true }),
        createElement(Img, { ...SNIPPET, preload: true }),
      ),
    twice,
  )
  expect(preloadLink(twice.render().head)).toMatchObject(PRELOAD_LINK)
})

test("Picture with preload preloads its first source with type", async () => {
  const head = createHead()
  await html(() => createElement(Picture, { ...PICTURE_SNIPPET, preload: true }), head)
  expect(preloadLink(head.render().head)).toMatchObject(PICTURE_PRELOAD_LINK)
})

test("a ref is the app's, not an attribute, and crossOrigin reaches the preload link", async () => {
  const head = createHead()
  const out = await html(
    () =>
      createElement(Img, { ...SNIPPET, preload: true, crossOrigin: "anonymous", ref: createRef<HTMLImageElement>() }),
    head,
  )
  expect(out.toLowerCase()).toBe(`<img ${PRELOAD_ATTRIBUTES} crossorigin="anonymous"/>`)
  expect(preloadLink(head.render().head)).toMatchObject({ ...PRELOAD_LINK, crossorigin: "anonymous" })
})
