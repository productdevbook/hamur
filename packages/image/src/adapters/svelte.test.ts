import { expect, test } from "bun:test"
import { join } from "node:path"
import { createHead, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { compileSvelte, compileSvelteModule } from "../../../adapter-svelte/src/plugin.ts"
import {
  ATTRIBUTES,
  BARE_ATTRIBUTES,
  canonical,
  LEGACY_IMG,
  PICTURE_PRELOAD_LINK,
  preloadLink,
  PRELOAD_ATTRIBUTES,
  PRELOAD_LINK,
  SOURCE,
  SRC,
  testEnvironment,
} from "./test/support.ts"

const adapter = join(import.meta.dir, "../../../adapter-svelte")
const environment = testEnvironment()

Bun.plugin({
  name: "hamur-image-svelte-server",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "server"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "server").code,
      loader: "js",
    }))
    build.module("#hamur/image/options", () => ({ exports: { default: environment.options }, loader: "object" }))
    build.module("#hamur/image/sources", () => ({ exports: { default: environment.sources }, loader: "object" }))
    build.module("#hamur/image/providers", () => ({ exports: { default: environment.providers }, loader: "object" }))
    build.onLoad(
      { filter: /packages[\\/]image[\\/]src[\\/]adapters[\\/](test[\\/])?[^\\/]*\.svelte$/ },
      async ({ path }) => ({
        contents: compileSvelte(path, await Bun.file(path).text(), "server").code.replace(
          /(from|import) ['"](svelte(?:\/[^'"]*)?)['"]/g,
          (_, keyword: string, specifier: string) => `${keyword} "${Bun.resolveSync(specifier, adapter)}"`,
        ),
        loader: "js",
      }),
    )
  },
})

const { render } = await import("../../../adapter-svelte/src/runtime/server.ts")
const { default: Page } = await import("./test/ImgPage.svelte")
const { default: PicturePage } = await import("./test/PicturePage.svelte")
const { default: CustomPage } = await import("./test/ImgCustomPage.svelte")
const { default: PreloadPage } = await import("./test/ImgPreloadPage.svelte")
const { default: PicturePreloadPage } = await import("./test/PicturePreloadPage.svelte")

test("the conformance snippet renders the attribute string of the other libraries, with fetchpriority and class after it", async () => {
  const context = {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component: Page }] },
    payload: {},
    head: {},
    app: {},
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  const body = String((await render(context)).body)
    .replace(/<!--.*?-->/g, "")
    .replace(/ onload="this\.__e=event" onerror="this\.__e=event"/, "")
    .replace(/\s*\/>$/, ">")
  expect(body).toBeOneOf([
    `<img ${ATTRIBUTES} fetchpriority="high" class="hero">`,
    `<img ${BARE_ATTRIBUTES} fetchpriority="high" class="hero">`,
  ])
})

test("Picture renders one webp <source> and the img in the format of a PNG source, then the img alone for a provider with no formats", async () => {
  const context = {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component: PicturePage }] },
    payload: {},
    head: {},
    app: {},
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  const body = canonical(String((await render(context)).body))
  expect(body).toBe(
    `<picture>${SOURCE}${LEGACY_IMG.replace('decoding="async">', 'decoding="async" class="hero">')}</picture><img src="/a.png" width="300" height="200" alt="" loading="lazy" decoding="async">`,
  )
})

test("a children snippet renders the app's markup from the computed src, before it loads, and its imgAttrs spread on an <img> gives the markup of Img", async () => {
  const context = {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component: CustomPage }] },
    payload: {},
    head: {},
    app: {},
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  const body = canonical(String((await render(context)).body))
  expect(body).toBe(`<div data-src="${SRC}" data-loaded="false"></div><img ${ATTRIBUTES}>`)
})

async function renderWithHead(component: unknown) {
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
  return { body: canonical(String((await render(context)).body)), head }
}

test("preload makes both Img of one src eager and high and pushes one preload link", async () => {
  const { body, head } = await renderWithHead(PreloadPage)
  expect(body).toBe(`<img ${PRELOAD_ATTRIBUTES}><img ${PRELOAD_ATTRIBUTES}>`)
  expect(preloadLink(head.render().head)).toMatchObject(PRELOAD_LINK)
})

test("Picture with preload preloads its first source with type", async () => {
  const { head } = await renderWithHead(PicturePreloadPage)
  expect(preloadLink(head.render().head)).toMatchObject(PICTURE_PRELOAD_LINK)
})
