import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { deflateSync } from "node:zlib"
import { readImageMeta } from "hamur/kit"
import { buildFixture, type Fixture } from "../../../../tests/utils/app.ts"
import openFsDriver from "../../../blob/src/drivers/fs.ts"
import { createBlobStore } from "../../../blob/src/runtime/store.ts"
import type { ImageBlobStore } from "../types.ts"
import { createImageEndpoint } from "./endpoint.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, Bun.hash.crc32(out.subarray(4, 8 + data.length)))
  return out
}

/** An 8-bit RGB PNG of a gradient. */
function png(width: number, height: number): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header[8] = 8
  header[9] = 2
  const stride = width * 3 + 1
  const rows = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) rows.set([x & 255, y & 255, 128], y * stride + 1 + x * 3)
  }
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", new Uint8Array(deflateSync(rows))),
    chunk("IEND", new Uint8Array()),
  ]
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

const AVATAR = png(256, 128)
const sizeOf = async (response: Response) => {
  const meta = readImageMeta(new Uint8Array(await response.arrayBuffer()), "png")
  return [meta.width, meta.height]
}

describe("blob sources, in process", () => {
  const blobs = new Map<string, Uint8Array<ArrayBuffer>>()
  const asked: string[] = []
  const diskReads: string[] = []
  const store: ImageBlobStore = {
    get: async (key) => {
      asked.push(key)
      const bytes = blobs.get(key)
      return bytes && new Blob([bytes])
    },
  }
  const cache = new Map<string, Uint8Array>()
  /** What a minute without requests does to the tags the endpoint remembers. */
  const expire = () => {
    for (const key of cache.keys()) if (key.startsWith("image-blob:")) cache.delete(key)
  }
  const endpointOf = (blob: ImageBlobStore | "none" = store, maxBytes = 26_214_400) => {
    const answer = createImageEndpoint({
      options: { baseURL: "/", widths: [64, 128], domains: [], alias: {} },
      sources: { "/blob/avatars/1.png": [256, 128, "png", "aaaaaaaa"] },
      endpoint: { dev: false, dirs: [], assets: false, maxPixels: 50_000_000, maxBytes, blobPrefix: "/blob/" },
      readSource: async (path) => {
        diskReads.push(path)
        return AVATAR
      },
      readAsset: async (path) => {
        diskReads.push(path)
        return AVATAR
      },
      ...(blob === "none" ? {} : { blob }),
      cache: () => ({
        getItemRaw: async (key) => cache.get(key),
        setItemRaw: async (key, value) => void cache.set(key, value),
      }),
    })
    return (path: string, init?: RequestInit) => answer(new Request(`http://localhost${path}`, init))
  }

  beforeAll(() => {
    blobs.set("avatars/1.png", AVATAR)
    blobs.set("notes/a.txt", new Uint8Array(new TextEncoder().encode("not an image")))
    blobs.set(
      "logo.svg",
      new Uint8Array(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>')),
    )
    blobs.set(".hidden/a.png", AVATAR)
  })

  test("a src below the prefix is the blob key: resized from the store and never read from the source dir; a repeat and a 304 ask the store nothing", async () => {
    const get = endpointOf()
    const first = await get("/_hamur/image/w_64/blob/avatars/1.png.png")
    expect([first.status, first.headers.get("content-type"), first.headers.get("cache-control")]).toEqual([
      200,
      "image/png",
      "public, max-age=3600",
    ])
    const etag = first.headers.get("etag")!
    expect(await sizeOf(first)).toEqual([64, 32])
    expect(asked).toEqual(["avatars/1.png"])
    const repeat = await get("/_hamur/image/w_64/blob/avatars/1.png.png")
    expect([repeat.status, repeat.headers.get("etag")]).toEqual([200, etag])
    const again = await get("/_hamur/image/w_64/blob/avatars/1.png.png", { headers: { "if-none-match": etag } })
    expect([again.status, again.headers.get("etag")]).toEqual([304, etag])
    expect(asked).toEqual(["avatars/1.png"])
    expect(diskReads).toEqual([])
  })

  test("a blob put again is tagged by the bytes read: a new cache key once the remembered tag expires, and at once for a variant not cached", async () => {
    const get = endpointOf()
    expect((await get("/_hamur/image/w_64/blob/avatars/2.png.png")).status).toBe(404)
    blobs.set("avatars/2.png", png(128, 128))
    const first = await get("/_hamur/image/w_64/blob/avatars/2.png.png")
    expect(await sizeOf(first)).toEqual([64, 64])
    blobs.set("avatars/2.png", png(256, 64))
    const other = await get("/_hamur/image/w_128/blob/avatars/2.png.png")
    expect(await sizeOf(other)).toEqual([128, 32])
    const second = await get("/_hamur/image/w_64/blob/avatars/2.png.png", {
      headers: { "if-none-match": first.headers.get("etag")! },
    })
    expect(second.status).toBe(200)
    expect(second.headers.get("etag")).not.toBe(first.headers.get("etag"))
    expect(await sizeOf(second)).toEqual([64, 16])
    blobs.set("avatars/2.png", png(128, 128))
    expire()
    const back = await get("/_hamur/image/w_64/blob/avatars/2.png.png")
    expect(back.headers.get("etag")).toBe(first.headers.get("etag"))
    expect(await sizeOf(back)).toEqual([64, 64])
    blobs.delete("avatars/2.png")
    expire()
    const gone = await get("/_hamur/image/w_64/blob/avatars/2.png.png", {
      headers: { "if-none-match": back.headers.get("etag")! },
    })
    expect([gone.status, await gone.text()]).toEqual([404, 'image: blob "avatars/2.png" not found'])
  })

  test("a missing blob or a key with a segment starting with a dot answers 404 naming the key, without a disk lookup, also with no store to read", async () => {
    for (const get of [endpointOf(), endpointOf("none")]) {
      const response = await get("/_hamur/image/w_64/blob/avatars/9.png.png")
      expect([response.status, await response.text()]).toEqual([404, 'image: blob "avatars/9.png" not found'])
    }
    const count = asked.length
    const hidden = await endpointOf()("/_hamur/image/w_64/blob/.hidden/a.png.png")
    expect([hidden.status, await hidden.text()]).toEqual([404, 'image: blob ".hidden/a.png" not found'])
    expect(asked.length).toBe(count)
    expect(diskReads).toEqual([])
  })

  test("a key with an empty segment, an encoded separator, a backslash, bytes that are not UTF-8 or more than 1024 bytes is refused before the store", async () => {
    const get = endpointOf()
    const count = asked.length
    for (const path of [
      "blob/a//b.png",
      "blob/a%2F..%2Fb.png",
      "blob/a%5C..%5Cb.png",
      "blob/%2e%2e%2F%2e%2e%2Fb.png",
      "blob/%ff.png",
    ]) {
      const response = await get(`/_hamur/image/w_64/${path}.png`)
      expect([path, response.status, await response.text()]).toEqual([
        path,
        400,
        "image: source path escapes the source dir",
      ])
    }
    const long = await get(`/_hamur/image/w_64/blob/${"a".repeat(1025)}.png`)
    expect([long.status, await long.text()]).toEqual([400, "image: blob key is longer than 1024 bytes"])
    expect(asked.length).toBe(count)
  })

  test("a blob that is not a JPEG, PNG or WebP, or is larger than image.maxBytes, is refused; its bytes are never answered", async () => {
    expire()
    const text = await endpointOf()("/_hamur/image/w_64/blob/notes/a.txt.png")
    expect([text.status, await text.text()]).toEqual([400, "image: source is not a JPEG, PNG or WebP image"])
    const svg = await endpointOf()("/_hamur/image/w_64/blob/logo.svg.png")
    expect([svg.status, await svg.text()]).toEqual([
      400,
      "image: source is SVG, which this endpoint does not transform; link it directly",
    ])
    const large = await endpointOf(store, 100)("/_hamur/image/w_64/blob/avatars/1.png.png")
    expect([large.status, await large.text()]).toEqual([413, "image: blob source is larger than image.maxBytes"])
  })

  test("a width outside image.widths must be the blob's own width", async () => {
    const own = await endpointOf()("/_hamur/image/w_256/blob/avatars/1.png.png")
    expect([own.status, ...(await sizeOf(own))]).toEqual([200, 256, 128])
    const other = await endpointOf()("/_hamur/image/w_100/blob/avatars/1.png.png")
    expect([other.status, await other.text()]).toEqual([
      400,
      "image: width 100 is not an allowed size (image.widths, or the source's own width)",
    ])
  })
})

describe("the bun preset", () => {
  let fixture: Fixture

  beforeAll(async () => {
    fixture = await buildFixture("image-endpoint", {
      preset: "bun",
      serve: "bun",
      prepare: async (root) => {
        await writeFile(
          join(root, "hamur.config.ts"),
          `import image from "@hamur/image";
import blob from "@hamur/blob";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { scripts: false }, use: [image({ sources: { blob: { prefix: "/blob/" } } }), blob()] }));\n`,
        )
        const blob = createBlobStore(async () =>
          openFsDriver({ driver: "fs", base: join(root, ".data/blob") }, () => undefined),
        )
        await blob.put("avatars/1.png", AVATAR, { contentType: "image/png" })
      },
    })
  }, 120_000)

  afterAll(async () => {
    await fixture?.close()
  })

  test("a blob put under avatars/1.png is served resized at /_hamur/image/w_64/blob/avatars/1.png.png, and a missing one answers 404", async () => {
    const response = await fixture.fetch("/_hamur/image/w_64/blob/avatars/1.png.png")
    expect([response.status, response.headers.get("content-type")]).toEqual([200, "image/png"])
    expect(await sizeOf(response)).toEqual([64, 32])
    const missing = await fixture.fetch("/_hamur/image/w_64/blob/avatars/2.png.png")
    expect([missing.status, await missing.text()]).toEqual([404, 'image: blob "avatars/2.png" not found'])
  })
})
