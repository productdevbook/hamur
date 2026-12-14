import { expect, test } from "bun:test"
import { createComponent, type Component } from "solid-js"
import { dynamic } from "@solidjs/web"
import { createHead, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { render } from "../../../adapter-solid/src/runtime/server.ts"
import { createImg } from "./solid-img.ts"
import { createPicture } from "./solid-picture.ts"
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
  return String((await render(context)).body).replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, "")
}

const IMG = canonical(`<img ${ATTRIBUTES}/>`)

test("the conformance snippet renders the attribute string of the other libraries", async () => {
  expect(canonical(await html(() => createComponent(Img, SNIPPET)))).toBe(IMG)
})

test("sizes as an object renders as its string form", async () => {
  expect(canonical(await html(() => createComponent(Img, { ...SNIPPET, sizes: { sm: "100vw", md: "50vw" } })))).toBe(
    IMG,
  )
})

test("fetchpriority and class are passed through", async () => {
  const out = await html(() => createComponent(Img, { ...SNIPPET, fetchpriority: "high", class: "hero" }))
  expect(out).toContain('fetchpriority="high"')
  expect(out).toMatch(/class="hero ?"/)
})

test("Picture renders one webp <source> and the img in the format of a PNG source", async () => {
  expect(canonical(await html(() => createComponent(Picture, PICTURE_SNIPPET)))).toBe(PICTURE)
})

test("Picture renders the img alone for a provider with no formats", async () => {
  expect(canonical(await html(() => createComponent(Picture, { ...PICTURE_SNIPPET, provider: "none" })))).toBe(
    '<img src="/a.png" width="300" height="200" alt="" loading="lazy" decoding="async">',
  )
})

test("onLoad and onError are listeners: they do not appear in the markup", async () => {
  expect(canonical(await html(() => createComponent(Img, { ...SNIPPET, onLoad: () => {}, onError: () => {} })))).toBe(
    IMG,
  )
})

test("a function child renders the app's markup from the computed src, before it loads", async () => {
  const out = await html(() =>
    createComponent(Img, {
      ...SNIPPET,
      children: ({ src, isLoaded }: { src: string; isLoaded: boolean }) =>
        createComponent(dynamic(() => "div", { static: true }) as Component<Record<string, unknown>>, {
          "data-src": src,
          "data-loaded": String(isLoaded),
        }),
    }),
  )
  expect(canonical(out)).toBe(`<div data-src="${SRC}" data-loaded="false"></div>`)
})

test("imgAttrs spread on the app's own <img> gives the same markup as Img", async () => {
  const out = await html(() =>
    createComponent(Img, {
      ...SNIPPET,
      children: ({ imgAttrs }: { imgAttrs: object }) =>
        createComponent(
          dynamic(() => "img", { static: true }) as Component<Record<string, unknown>>,
          imgAttrs as Record<string, unknown>,
        ),
    }),
  )
  expect(canonical(out)).toBe(IMG)
})

test("preload makes the img eager and high and pushes one preload link, also for two Img of one src", async () => {
  const head = createHead()
  expect(canonical(await html(() => createComponent(Img, { ...SNIPPET, preload: true }), head))).toBe(
    `<img ${PRELOAD_ATTRIBUTES}>`,
  )
  expect(preloadLink(head.render().head)).toMatchObject(PRELOAD_LINK)
  const twice = createHead()
  await html(
    () =>
      [
        createComponent(Img, { ...SNIPPET, preload: true }),
        createComponent(Img, { ...SNIPPET, preload: true }),
      ] as never,
    twice,
  )
  expect(preloadLink(twice.render().head)).toMatchObject(PRELOAD_LINK)
})

test("Picture with preload preloads its first source with type", async () => {
  const head = createHead()
  await html(() => createComponent(Picture, { ...PICTURE_SNIPPET, preload: true }), head)
  expect(preloadLink(head.render().head)).toMatchObject(PICTURE_PRELOAD_LINK)
})
