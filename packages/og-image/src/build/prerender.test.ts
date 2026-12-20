import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext, PrerenderPage, PrerenderRun } from "hamur/kit"
import { readModuleAsset } from "../../../hamur/src/kit/assets.ts"
import { withHamur } from "../../../hamur/src/kit/context.ts"
import { decodePrerenderImage, encodePrerenderImage, OG_HEADER } from "../raster/job.ts"
import type { View } from "../raster/webview.ts"
import { prerenderImages, servePublic } from "./prerender.ts"

const root = await mkdtemp(join(tmpdir(), "hamur-og-public-"))
await mkdir(join(root, "public/img"), { recursive: true })
await writeFile(join(root, "public/img/logo é.png"), "logo")
await writeFile(join(root, "secret.txt"), "secret")
afterAll(() => rm(root, { recursive: true, force: true }))

test("the build answers an image's request from .output/public below baseURL, and nothing outside it", async () => {
  const serve = servePublic(join(root, "public"), "/docs/")
  expect(await (await serve("/docs/img/logo%20%C3%A9.png"))!.text()).toBe("logo")
  for (const path of [
    "/docs/img/missing.png",
    "/img/logo%20%C3%A9.png",
    "/docs/../secret.txt",
    "/docs/%2E%2E/secret.txt",
    "/docs/img/..%2F..%2Fsecret.txt",
    "/docs/%E0%A4%A",
    "/docs/",
    "/docs/img//logo.png",
  ]) {
    expect(await serve(path)).toBeUndefined()
  }
})

test("the prerender header carries the image job and nothing else decodes as one", () => {
  const image = { file: "0123456789abcdef.png", html: "<h1>A</h1>", width: 1200, height: 630, template: "Post" }
  expect(decodePrerenderImage(encodePrerenderImage(image))).toEqual(image)
  expect(decodePrerenderImage("not base64url!")).toBeUndefined()
  expect(decodePrerenderImage(encodePrerenderImage({ ...image, width: 0 }))).toBeUndefined()
})

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** The hooks `prerenderImages` adds, run over `pages` (path to image file), with the documents Chrome was given. */
async function drawPages(
  pages: Array<[path: string, file: string]>,
  screenshot: () => Promise<Blob>,
  timeout = 10_000,
) {
  const hooks: Record<string, (...args: never[]) => unknown> = {}
  const hamur = {
    options: { app: { baseURL: "/" }, outputDir: root },
    hooks: { hook: (name: string, fn: (...args: never[]) => unknown) => void (hooks[name] = fn) },
  } as unknown as HamurContext
  const documents: string[] = []
  const view = {
    navigate: async () => {},
    addEventListener: () => {},
    cdp: async (method: string, params?: Record<string, unknown>) => {
      if (method === "Page.setDocumentContent") documents.push(String(params!.html))
      return method === "Page.getFrameTree" ? { frameTree: { frame: { id: "main" } } } : {}
    },
    evaluate: async () => true,
    screenshot,
    close: () => {},
  } as unknown as View
  prerenderImages(hamur, { create: () => view, timeout })
  await withHamur(hamur, async () => {
    for (const [path, file] of pages) {
      const html = `<h1>${file}</h1>`
      const headers = new Headers({
        [OG_HEADER]: encodePrerenderImage({ file, html, width: 1200, height: 630, template: "Post" }),
      })
      ;(hooks["prerender:page"] as (page: Partial<PrerenderPage>) => void)({ path, headers })
    }
    await (hooks["prerender:done"] as (pages: never[], run: Partial<PrerenderRun>) => Promise<void>)([], {
      checkOnly: false,
    })
  })
  return { hamur, documents }
}

test("pages that name one image give one drawing and one file", async () => {
  const { hamur, documents } = await drawPages(
    [
      ["/", "aaaaaaaaaaaaaaaa.png"],
      ["/b", "aaaaaaaaaaaaaaaa.png"],
      ["/c", "aaaaaaaaaaaaaaaa.png"],
      ["/d", "bbbbbbbbbbbbbbbb.png"],
    ],
    async () => new Blob([PNG]),
  )
  expect(documents).toHaveLength(2)
  for (const name of ["aaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbb"])
    expect((await readModuleAsset(hamur, `_hamur/og/${name}.png`))?.size).toBe(PNG.length)
})

test("an image that does not settle names the first page that asked for it", async () => {
  const hung = drawPages(
    [
      ["/first", "cccccccccccccccc.png"],
      ["/second", "cccccccccccccccc.png"],
    ],
    () => new Promise<Blob>(() => {}),
    500,
  )
  await expect(hung).rejects.toThrow('og-image: /first: template "Post" did not finish loading')
})
