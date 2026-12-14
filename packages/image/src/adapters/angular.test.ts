import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { createSSRApp, h, type Component } from "vue"
import { renderToString } from "vue/server-renderer"
import { createAppContext, createHead, createState, type AdapterBuildContext, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { HeadKey } from "../../../adapter-vue/src/context.ts"
import { compileStep, linkStep } from "../../../adapter-angular/src/compile.ts"
import { createImg } from "./vue-img.ts"
import { createPicture } from "./vue-picture.ts"
import {
  canonical,
  PICTURE_PRELOAD_LINK,
  PICTURE_SNIPPET,
  preloadLink,
  PRELOAD_LINK,
  SNIPPET,
  testEnvironment,
  testImgAttributes,
  testPictureAttributes,
} from "./test/support.ts"

const ADAPTER = resolve(import.meta.dir, "../../../adapter-angular")
const PACKAGE = resolve(import.meta.dir, "../..")
const PROPS = `src="/a.png" width="300" sizes="sm:100vw md:50vw" alt=""`

const TEMPLATES = {
  Snippet: `<img hamurImg ${PROPS} />`,
  Passed: `<img hamurImg src="/a.png" width="300" sizes="sm:100vw md:50vw" alt="" fetchpriority="high" class="hero" />`,
  SizesObject: `<img hamurImg src="/a.png" width="300" [sizes]="{ sm: '100vw', md: '50vw' }" alt="" />`,
  Picture: `<hamur-picture ${PROPS} format="webp" />`,
  PictureNone: `<hamur-picture ${PROPS} format="webp" provider="none" />`,
  Preload: `<img hamurImg ${PROPS} preload />`,
  PreloadTwice: `<img hamurImg ${PROPS} preload /><img hamurImg ${PROPS} preload />`,
  PicturePreload: `<hamur-picture ${PROPS} format="webp" preload />`,
}

const root = await mkdtemp(join(tmpdir(), "hamur-image-angular-"))
afterAll(() => rm(root, { recursive: true, force: true }))
await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
for (const entry of await readdir(join(ADAPTER, "node_modules")))
  if (!entry.startsWith(".")) await symlink(join(ADAPTER, "node_modules", entry), join(root, "node_modules", entry))
await symlink(PACKAGE, join(root, "node_modules/@hamur/image"))
await mkdir(join(root, "app"))
await writeFile(
  join(root, "app/hosts.ts"),
  `import { Component } from "@angular/core"\nimport { Img, Picture } from ${JSON.stringify("@hamur/image/angular")}\n\n${Object.entries(
    TEMPLATES,
  )
    .map(
      ([name, template]) =>
        `@Component({ imports: [Img, Picture], template: ${JSON.stringify(`<div id="case">${template}</div>`)} })\nexport class ${name}Host {}\n`,
    )
    .join("\n")}`,
)

const build: AdapterBuildContext = {
  target: "server",
  dev: false,
  hmr: false,
  rootDir: root,
  buildDir: join(root, ".hamur"),
}
const compile = compileStep(build)
const link = linkStep(build)
const OWN =
  /[\\/]adapter-angular[\\/]src[\\/](?!.*\.(?:test|d)\.ts$).+\.ts$|[\\/]image[\\/]src[\\/]adapters[\\/]angular[^\\/]*\.ts$|[\\/]hamur-image-angular-[^\\/]+[\\/]app[\\/].+\.ts$/
const ANGULAR = /[\\/]@angular[\\/](?!compiler)[^\\/]+[\\/]fesm2022[\\/].+\.mjs$/

const environment = testEnvironment()
Bun.plugin({
  name: "hamur-image-angular-test",
  setup(builder) {
    builder.module("#hamur/image/options", () => ({ exports: { default: environment.options }, loader: "object" }))
    builder.module("#hamur/image/sources", () => ({ exports: { default: environment.sources }, loader: "object" }))
    builder.module("#hamur/image/providers", () => ({ exports: { default: environment.providers }, loader: "object" }))
    builder.onLoad({ filter: OWN }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await compile.transform(code, { id: path, loader: "ts", target: "server", dev: false })
      return out && typeof out === "object" ? { contents: out.code, loader: "js" } : { contents: code, loader: "ts" }
    })
    builder.onLoad({ filter: ANGULAR }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await link.transform(code, { id: path, loader: "js", target: "server", dev: false })
      return { contents: typeof out === "string" ? out : code, loader: "js" }
    })
  },
})

const { render } = await import("../../../adapter-angular/src/runtime/server.ts")
const loaded = (await import(join(root, "app/hosts.ts"))) as Record<string, unknown>
const hosts = Object.fromEntries(Object.keys(TEMPLATES).map((name) => [name, loaded[`${name}Host`]])) as Record<
  keyof typeof TEMPLATES,
  unknown
>

const VueImg = createImg(testImgAttributes())
const VuePicture = createPicture(testPictureAttributes())

const ROUTE = {
  name: "index",
  path: "/",
  fullPath: "/",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
}

async function angular(component: unknown): Promise<{ markup: string; head: ReturnType<typeof createHead> }> {
  const head = createHead()
  const context = {
    url: new URL("http://localhost/"),
    route: ROUTE,
    tree: { components: [{ id: "host", component }] },
    payload: {},
    head,
    app: createAppContext({ state: createState(), config: { public: {} } as never, head }),
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  const body = String((await render(context)).body)
  const inner = /<div id="case"[^>]*>([\s\S]*)<\/div>/.exec(body)?.[1]
  if (inner === undefined) throw new Error(`the host did not render: ${body}`)
  return { markup: inner, head }
}

async function vue(
  component: unknown,
  props: Record<string, unknown>,
): Promise<{ markup: string; head: ReturnType<typeof createHead> }> {
  const head = createHead()
  const app = createSSRApp({ render: () => h(component as Component, props) })
  app.provide(HeadKey, head)
  return { markup: await renderToString(app), head }
}

/** Angular's `ngh`, `_ngcontent` and `_nghost` attributes, the `<hamur-picture>` host and the order of the attributes are the only differences from the Vue entry's markup. */
function normal(html: string): string {
  return canonical(html)
    .replace(/<\/?hamur-picture\b[^>]*>/g, "")
    .replace(/ (?:ngh|_ng(?:host|content)-[\w-]+)(?:="[^"]*")?/g, "")
    .replace(/<(\w+)((?: [\w:-]+(?:="[^"]*")?)*)>/g, (_, tag: string, attributes: string) => {
      const sorted = [...attributes.matchAll(/ ([\w:-]+(?:="[^"]*")?)/g)].map(([, attribute]) => attribute!).sort()
      return `<${tag}${sorted.map((attribute) => ` ${attribute}`).join("")}>`
    })
}

test("Img on an <img> renders the attributes of the vue entry", async () => {
  expect(normal((await angular(hosts.Snippet)).markup)).toBe(normal((await vue(VueImg, SNIPPET)).markup))
}, 60_000)

test("sizes bound to an object renders as its string form", async () => {
  expect(normal((await angular(hosts.SizesObject)).markup)).toBe(normal((await angular(hosts.Snippet)).markup))
})

test("a template's own fetchpriority and class stay on the element beside the computed attributes", async () => {
  const props = { ...SNIPPET, width: "300", fetchpriority: "high", class: "hero" }
  const { markup } = await angular(hosts.Passed)
  expect(normal(markup)).toBe(normal((await vue(VueImg, props)).markup))
  expect(markup).not.toContain("hamurimg")
}, 60_000)

test("Picture renders the vue entry's webp <source> and <img> in the format of a PNG source", async () => {
  expect(normal((await angular(hosts.Picture)).markup)).toBe(normal((await vue(VuePicture, PICTURE_SNIPPET)).markup))
}, 60_000)

test("Picture renders the img alone for a provider with no formats", async () => {
  const props = { ...PICTURE_SNIPPET, provider: "none" }
  expect(normal((await angular(hosts.PictureNone)).markup)).toBe(normal((await vue(VuePicture, props)).markup))
}, 60_000)

test("preload makes the img eager and high and pushes one preload link, also for two Img of one src", async () => {
  const one = await angular(hosts.Preload)
  expect(normal(one.markup)).toBe(normal((await vue(VueImg, { ...SNIPPET, preload: true })).markup))
  expect(preloadLink(one.head.render().head)).toMatchObject(PRELOAD_LINK)
  const two = await angular(hosts.PreloadTwice)
  expect(preloadLink(two.head.render().head)).toMatchObject(PRELOAD_LINK)
}, 60_000)

test("Picture preload pushes the link of its first source with type", async () => {
  const { head } = await angular(hosts.PicturePreload)
  expect(preloadLink(head.render().head)).toMatchObject(PICTURE_PRELOAD_LINK)
}, 60_000)
