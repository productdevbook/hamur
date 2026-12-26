import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "./context.ts"
import {
  metadataImageMeta,
  metadataImageWarnings,
  pageImageMeta,
  pageKeyOf,
  scanMetadataImages,
  type MetadataImage,
} from "./metadata-images.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const text = (value: string) => [...value].map((char) => char.charCodeAt(0))
const png = (width: number, height: number, pad = 0) =>
  new Uint8Array([
    0x89,
    ...text("PNG"),
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    0,
    0,
    0,
    13,
    ...text("IHDR"),
    0,
    0,
    width >> 8,
    width & 255,
    0,
    0,
    height >> 8,
    height & 255,
    ...new Array(pad).fill(0),
  ])

async function project(
  files: Record<string, Uint8Array | string>,
  site: { url?: string } = { url: "https://example.com" },
): Promise<HamurContext> {
  const root = await mkdtemp(join(tmpdir(), "hamur-og-"))
  dirs.push(root)
  for (const [file, content] of Object.entries(files)) {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), content)
  }
  return {
    options: {
      rootDir: root,
      srcDir: join(root, "app"),
      dir: { pages: ["pages"], layouts: "layouts", middleware: "middleware" },
      site,
      app: { baseURL: "/", buildAssetsDir: "/_hamur/" },
    },
  } as unknown as HamurContext
}

const find = (images: MetadataImage[], folder: string, kind: string) =>
  images.find((image) => image.folder === folder && image.kind === kind)

test("scan: app/, the pages folder and nested folders, with header size, type, alt and a hashed URL", async () => {
  const hamur = await project({
    "app/opengraph-image.png": png(1200, 630),
    "app/opengraph-image.alt.txt": "  The site \n",
    "app/pages/blog/opengraph-image.png": png(600, 315),
    "app/pages/blog/twitter-image.png": png(800, 418),
    "app/pages/blog/twitter-image.alt.txt": "Blog card",
    "app/pages/(marketing)/opengraph-image.png": png(10, 20),
    "app/pages/_private/opengraph-image.png": png(1, 1),
    "app/pages/index.ts": "",
  })
  const images = scanMetadataImages(hamur)
  expect(images.map((image) => `${image.kind}:${image.folder}`).sort()).toEqual([
    "opengraph:(marketing)",
    "opengraph:.",
    "opengraph:blog",
    "twitter:blog",
  ])
  const root = find(images, ".", "opengraph")!
  expect(root).toMatchObject({ width: 1200, height: 630, type: "image/png", alt: "The site" })
  expect(root.url).toMatch(/^\/_hamur\/opengraph-image-[0-9a-f]{8}\.png$/)
  expect(find(images, "blog", "opengraph")!.alt).toBeUndefined()
  expect(find(images, "blog", "twitter")!.alt).toBe("Blog card")
})

test("scan: a file that is not its extension's type names the file", async () => {
  const hamur = await project({ "app/pages/blog/opengraph-image.png": new Uint8Array(40) })
  expect(() => scanMetadataImages(hamur)).toThrow(
    "app/pages/blog/opengraph-image.png: HAMUR_E1455 not a PNG file (no IHDR chunk)",
  )
})

test("each pages folder has its own images and falls back to the app independently", async () => {
  const hamur = await project({
    "app/opengraph-image.png": png(1200, 630),
    "app/pages/opengraph-image.png": png(640, 320),
    "app/pages/twitter-image.png": png(300, 200),
    "app/store/opengraph-image.png": png(800, 400),
    "app/twitter-image.png": png(600, 300),
  })
  hamur.options.dir.pages.push("store")
  const images = scanMetadataImages(hamur)
  const tags = (file: string) => pageImageMeta(hamur, images, join(hamur.options.srcDir, file))
  expect(tags("pages/home.ts")).toContainEqual({ property: "og:image:width", content: "640" })
  expect(tags("store/items.ts")).toContainEqual({ property: "og:image:width", content: "800" })
  expect(tags("store/items.ts")).toContainEqual({
    name: "twitter:image",
    content: images.find(({ folder, kind }) => folder === "." && kind === "twitter")!.url,
  })
})

test("meta: the nearest folder wins per kind, and app/ is the last resort", async () => {
  const hamur = await project({
    "app/opengraph-image.png": png(1200, 630),
    "app/twitter-image.png": png(1000, 500),
    "app/pages/blog/opengraph-image.png": png(600, 315),
    "app/pages/blog/opengraph-image.alt.txt": "Blog",
    "app/pages/blog/archive/opengraph-image.png": png(300, 200),
    "app/pages/opengraph-image.png": png(1, 1),
  })
  const images = scanMetadataImages(hamur)
  const content = (key: string | undefined, name: string) =>
    metadataImageMeta(images, key).find((tag) => (tag.property ?? tag.name) === name)?.content
  expect(content("blog/a", "og:image:width")).toBe("600")
  expect(content("blog/a", "og:image:alt")).toBe("Blog")
  expect(content("blog/archive/2026", "og:image:width")).toBe("300")
  expect(content("blog", "og:image:width")).toBe("600")
  expect(content("blog/index", "og:image:width")).toBe("600")
  expect(content("about", "og:image:width")).toBe("1")
  expect(content(undefined, "og:image:width")).toBe("1200")
  expect(content("blog/a", "twitter:image")).toBe(images.find((image) => image.kind === "twitter")!.url)
  expect(metadataImageMeta(images, "blog/a").map((tag) => tag.property ?? tag.name)).toEqual([
    "og:image",
    "og:image:type",
    "og:image:width",
    "og:image:height",
    "og:image:alt",
    "twitter:image",
  ])
})

test("meta: a page <folder>.ext beside the folder takes the folder's image, and no file gives no tag", async () => {
  const hamur = await project({
    "app/pages/docs/opengraph-image.jpg": new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 5, 0, 7, 3, 0, 0, 0]),
  })
  const images = scanMetadataImages(hamur)
  expect(metadataImageMeta(images, "docs").find((tag) => tag.property === "og:image:type")!.content).toBe("image/jpeg")
  expect(metadataImageMeta(images, "other")).toEqual([])
})

test("pageKeyOf: the key below app/pages/, undefined elsewhere", async () => {
  const hamur = await project({})
  const { srcDir } = hamur.options
  expect(pageKeyOf(hamur, join(srcDir, "pages/blog/[slug].tsx"))).toBe("blog/[slug]")
  expect(pageKeyOf(hamur, join(srcDir, "../layer/pages/x.tsx"))).toBeUndefined()
})

test("warnings: site.url missing and a file over the limit", async () => {
  const hamur = await project(
    { "app/opengraph-image.png": png(1, 1, 8 * 1024 * 1024), "app/twitter-image.png": png(1, 1, 100) },
    {},
  )
  const lines = metadataImageWarnings(hamur, scanMetadataImages(hamur))
  expect(lines).toEqual([
    diagnostic("HAMUR_W1221", "og:image needs site.url for an absolute URL; the path is written"),
    diagnostic("HAMUR_W1222", "app/opengraph-image.png is 8.0 MB, over the 8 MB limit of Open Graph images"),
  ])
  expect(metadataImageWarnings(await project({}), [])).toEqual([])
})
