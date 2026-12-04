import { expect, test } from "bun:test"
import type { OgImageRuntime } from "../build/templates.ts"
import { createImageUrl, type ImageUrlOptions } from "./image-url.ts"
import type { ResolvedCall } from "./input.ts"

const CONFIG: OgImageRuntime = {
  template: "Default",
  width: 1200,
  height: 630,
  prerender: true,
  runtime: true,
  runtimeExt: "png",
  baseURL: "/",
  names: ["Default"],
  components: [],
  versions: { Default: "11111111" },
  files: { docs: "app/pages/docs/opengraph-image.png" },
}
const CALL: ResolvedCall = { template: "Default", props: { title: "A" }, width: 1200, height: 630 }

function setup(over: Partial<ImageUrlOptions> = {}) {
  const warnings: string[] = []
  const { imageUrl } = createImageUrl({
    config: CONFIG,
    dev: false,
    prerender: false,
    sign: async () => "f".repeat(64),
    warn: (message) => void warnings.push(message),
    ...over,
  })
  return { imageUrl, warnings }
}

test("a run-time render under ogImage.runtime gets the signed URL with the preset's extension", async () => {
  const route = { name: "blog-slug", path: "/blog/a" }
  expect(await setup().imageUrl(CALL, route)).toEqual({
    url: expect.stringMatching(/^\/_hamur\/og\/blog\/a\.[0-9a-f]{8}\.png\?p=[A-Za-z0-9_-]+&s=f{64}$/),
    ext: "png",
  })
  expect(await setup({ config: { ...CONFIG, runtimeExt: "svg" } }).imageUrl(CALL, route)).toEqual({
    url: expect.stringMatching(/\.svg\?p=[A-Za-z0-9_-]+&s=f{64}$/),
    ext: "svg",
  })
})

test("with ogImage.runtime off a run-time render warns once per route name", async () => {
  const { imageUrl, warnings } = setup({ config: { ...CONFIG, runtime: false } })
  for (const path of ["/blog/a", "/blog/b"]) expect(await imageUrl(CALL, { name: "blog-slug", path })).toBeUndefined()
  expect(warnings).toEqual([
    "[og-image] /blog/a calls defineOgImage but is not prerendered and ogImage.runtime is off; no og:image is written",
  ])
})

test("a prerendered page gets the static form and the file the build writes, hamur dev the unsigned form", async () => {
  const route = { name: "blog-slug", path: "/blog/a" }
  const prerendered = await setup({ prerender: true }).imageUrl(CALL, route)
  expect(prerendered).toEqual({
    url: expect.stringMatching(/^\/_hamur\/og\/blog\/a\.[0-9a-f]{8}\.png$/),
    ext: "png",
    file: expect.stringMatching(/^blog\/a\.[0-9a-f]{8}\.png$/),
  })
  expect(prerendered!.url).toBe(`/_hamur/og/${prerendered!.file}`)
  expect((await setup({ dev: true }).imageUrl(CALL, route))!.url).toMatch(
    /^\/_hamur\/og\/blog\/a\.[0-9a-f]{8}\.png\?p=[A-Za-z0-9_-]+$/,
  )
})

test("an opengraph-image file of the route wins, logged once in hamur dev", async () => {
  const { imageUrl, warnings } = setup({ dev: true, prerender: true })
  expect(await imageUrl(CALL, { name: "docs", path: "/docs" })).toBeUndefined()
  expect(await imageUrl(CALL, { name: "docs", path: "/docs" })).toBeUndefined()
  expect(warnings).toEqual([
    "[og-image] /docs has app/pages/docs/opengraph-image.png; defineOgImage writes no og:image there",
  ])
})
