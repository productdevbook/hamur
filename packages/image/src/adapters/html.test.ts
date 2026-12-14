import { expect, test } from "bun:test"
import { createHead, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { render } from "../../../adapter-html/src/runtime/server.ts"
import { createImg } from "./html-img.ts"
import { createPicture } from "./html-picture.ts"
import {
  ATTRIBUTES,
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

test("the conformance snippet renders one <img> with the attribute string of the other libraries", () => {
  expect(Img(SNIPPET)).toBe(`<img ${ATTRIBUTES}>`)
})

test("sizes as an object renders as its string form", () => {
  expect(Img({ ...SNIPPET, sizes: { sm: "100vw", md: "50vw" } })).toBe(`<img ${ATTRIBUTES}>`)
})

test("class and other attributes follow, a true attribute is bare and values are escaped", () => {
  expect(Img({ src: "/a.png", alt: 'a "b" & <c>', class: "hero", hidden: true, title: undefined })).toEndWith(
    'alt="a &quot;b&quot; &amp; &lt;c&gt;" loading="lazy" decoding="async" class="hero" hidden>',
  )
})

test("fetchpriority is a lower-case attribute", () => {
  expect(Img({ ...SNIPPET, fetchpriority: "high" })).toContain(' decoding="async" fetchpriority="high">')
})

test("Picture renders one webp <source> and the img in the format of a PNG source", () => {
  expect(Picture(PICTURE_SNIPPET)).toBe(PICTURE)
})

test("Picture puts other attributes on the img and renders the img alone for a provider with no formats", () => {
  expect(Picture({ ...PICTURE_SNIPPET, class: "hero" })).toBe(
    PICTURE.replace('decoding="async">', 'decoding="async" class="hero">'),
  )
  expect(Picture({ ...PICTURE_SNIPPET, provider: "none" })).toBe(
    '<img src="/a.png" width="300" height="200" alt="" loading="lazy" decoding="async">',
  )
})

test("custom renders the app's string from the computed src with string attributes and isLoaded false", () => {
  expect(
    Img({ ...SNIPPET, custom: ({ src, isLoaded }) => `<div data-src="${src}" data-loaded="${isLoaded}"></div>` }),
  ).toBe(`<div data-src="${SRC}" data-loaded="false"></div>`)
  expect(Img({ src: "/a.png", alt: "", custom: ({ imgAttrs }) => JSON.stringify(imgAttrs) })).toBe(
    '{"src":"/_hamur/image/v_aaaaaaaa/a.png.webp","width":"1200","height":"800","alt":"","loading":"lazy","decoding":"async"}',
  )
})

async function page(component: () => string): Promise<{ body: string; head: ReturnType<typeof createHead> }> {
  const head = createHead()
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
  return { body: String((await render(context)).body).replace(/<!--\/?hamur-(?:page|layout)-->/g, ""), head }
}

test("preload makes the img eager and high and pushes one preload link, also for two Img of one src", async () => {
  const one = await page(() => Img({ ...SNIPPET, preload: true }))
  expect(one.body).toBe(`<img ${PRELOAD_ATTRIBUTES}>`)
  expect(preloadLink(one.head.render().head)).toMatchObject(PRELOAD_LINK)
  const two = await page(() => Img({ ...SNIPPET, preload: true }) + Img({ ...SNIPPET, preload: true }))
  expect(preloadLink(two.head.render().head)).toMatchObject(PRELOAD_LINK)
})

test("Picture with preload preloads its first source with type", async () => {
  const { head } = await page(() => Picture({ ...PICTURE_SNIPPET, preload: true }))
  expect(preloadLink(head.render().head)).toMatchObject(PICTURE_PRELOAD_LINK)
})

test("placeholder paints a background and placeholderClass adds a class; the app's style wins and neither is an attribute", () => {
  const html = Img({
    ...SNIPPET,
    placeholder: "data:image/png;base64,AAAA",
    placeholderClass: "blur",
    class: "hero",
    style: "background-size: contain",
  })
  expect(html).toContain(' class="hero blur"')
  expect(html).toContain(
    'style="background-image: url(&quot;data:image/png;base64,AAAA&quot;); background-size: cover; background-position: center; background-repeat: no-repeat; background-size: contain"',
  )
  expect(html).not.toContain("placeholder")
  expect(Picture({ ...PICTURE_SNIPPET, placeholder: "/blur.png" })).toContain(
    "background-image: url(&quot;/blur.png&quot;)",
  )
})
