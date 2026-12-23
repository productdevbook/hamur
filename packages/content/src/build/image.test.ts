import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { ImageMeta } from "hamur"
import type { StandardSchemaV1 } from "hamur/server"
import { image } from "../image.ts"
import type { CollectionDefinition } from "../types.ts"
import { collectionEntries, type IndexContext } from "./index.ts"

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-content-image-"))
})
afterEach(() => rm(root, { recursive: true, force: true }))

const png = (width: number, height: number): Uint8Array => {
  const bytes = new Uint8Array(33)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

const files = async (entries: Record<string, string | Uint8Array>): Promise<void> => {
  for (const [path, data] of Object.entries(entries)) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), data)
  }
}

const ctx = (): IndexContext => ({
  rootDir: root,
  buildDir: join(root, ".hamur"),
  digest: "config-1",
  markdown: {},
  dev: false,
  log: () => {},
  images: { dir: join(root, ".hamur", "images"), url: "/_hamur/content-images/" },
})

const field: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    async validate(value) {
      const input = value as { cover?: unknown }
      const result = await image()["~standard"].validate(input.cover)
      if (result.issues) return { issues: result.issues.map((issue) => ({ ...issue, path: ["cover"] })) }
      return { value: { cover: result.value } }
    },
  },
}

const blog: CollectionDefinition = { type: "page", source: "blog/*.md", schema: field }

test("a relative path becomes the emitted asset with its size", async () => {
  await files({ "content/blog/x.md": "---\ncover: ./a.png\n---\n\nText.\n", "content/blog/a.png": png(800, 600) })
  const [entry] = await collectionEntries("blog", blog, ctx())
  const { cover } = entry as unknown as { cover: { src: string; width: number; height: number; format: string } }
  expect(cover.src).toMatch(/^\/_hamur\/content-images\/a-[0-9a-f]{8}\.png$/)
  expect({ width: cover.width, height: cover.height, format: cover.format }).toEqual({
    width: 800,
    height: 600,
    format: "png",
  })
  expect(await readdir(join(root, ".hamur", "images"))).toEqual([cover.src.slice("/_hamur/content-images/".length)])
})

test("a missing file fails with the file, the field and the path", async () => {
  await files({ "content/blog/x.md": "---\ncover: ./a.png\n---\n\nText.\n" })
  await expect(collectionEntries("blog", blog, ctx())).rejects.toThrow("content/blog/x.md: cover: ./a.png not found")
})

test("a URL fails", async () => {
  await files({ "content/blog/x.md": "---\ncover: https://example.com/a.png\n---\n\nText.\n" })
  await expect(collectionEntries("blog", blog, ctx())).rejects.toThrow(
    "content/blog/x.md: cover: https://example.com/a.png is not a relative path",
  )
})

test("an entry with an image is read again when the index is reused", async () => {
  await files({ "content/blog/x.md": "---\ncover: ./a.png\n---\n\nText.\n", "content/blog/a.png": png(800, 600) })
  await collectionEntries("blog", blog, ctx())
  await rm(join(root, ".hamur", "images"), { recursive: true })
  await collectionEntries("blog", blog, ctx())
  expect((await readdir(join(root, ".hamur", "images"))).length).toBe(1)
})

/** An object schema that runs its fields as Zod 4 does: a trait it checks, then `_zod.run` over a payload. */
const zodObject = (shape: Record<string, ReturnType<typeof image>>): StandardSchemaV1 => ({
  "~standard": {
    version: 1,
    vendor: "zod",
    async validate(value) {
      const output: Record<string, unknown> = {}
      const issues: StandardSchemaV1.Issue[] = []
      for (const [key, { _zod }] of Object.entries(shape)) {
        if (!_zod.traits.has("$ZodType")) throw new Error(`Invalid element at key "${key}": expected a Zod schema`)
        const payload = { value: (value as Record<string, unknown>)[key], issues: [] as StandardSchemaV1.Issue[] }
        const result = await _zod.run(payload, { async: true })
        issues.push(...result.issues.map((issue: StandardSchemaV1.Issue) => ({ ...issue, path: [key] })))
        output[key] = result.value
      }
      return issues.length ? { issues } : { value: output }
    },
  },
})

test("image() is an element of a Zod 4 object", async () => {
  const schema = zodObject({ cover: image() })
  const zod: CollectionDefinition = { type: "page", source: "blog/*.md", schema }
  await files({ "content/blog/x.md": "---\ncover: ./a.png\n---\n\nText.\n", "content/blog/a.png": png(800, 600) })
  const [entry] = await collectionEntries("blog", zod, ctx())
  expect(entry).toMatchObject({ cover: { width: 800, height: 600, format: "png" } })
  await files({ "content/blog/x.md": "---\ncover: ./b.png\n---\n\nText.\n" })
  await expect(collectionEntries("blog", zod, ctx())).rejects.toThrow("content/blog/x.md: cover: ./b.png not found")
})

test("the output of image() is the src of an Img", () => {
  const cover: StandardSchemaV1.InferOutput<ReturnType<typeof image>> = {
    src: "/a.png",
    width: 1,
    height: 1,
    format: "png",
  }
  const meta: ImageMeta = cover
  expect(meta.format).toBe("png")
})
