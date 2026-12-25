import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { deflateSync } from "node:zlib"
import { readImageMeta } from "hamur/kit"
import { buildFixture, type Fixture } from "../../../../tests/utils/app.ts"
import image from "../index.ts"
import type { ImageEndpointOptions, ImageSources } from "../types.ts"
import {
  createImageEndpoint,
  readFromDirs,
  transformImage,
  type EndpointEnvironment,
  type ImageTransform,
} from "./endpoint.ts"

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, Bun.hash.crc32(out.subarray(4, 8 + data.length)))
  return out
}

/** An 8-bit RGB PNG of a gradient; `idat` replaces the pixel data, so a header can claim any size. */
function png(width: number, height: number, idat?: Uint8Array): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header[8] = 8
  header[9] = 2
  let data = idat
  if (data === undefined) {
    const stride = width * 3 + 1
    const rows = new Uint8Array(stride * height)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) rows.set([x & 255, y & 255, 128], y * stride + 1 + x * 3)
    }
    data = new Uint8Array(deflateSync(rows))
  }
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", data),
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

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"></svg>'
const PHOTO = png(1000, 500)
const V = createHash("sha256").update(PHOTO).digest("hex").slice(0, 8)

const bytesOf = async (response: Response) => new Uint8Array(await response.arrayBuffer())
const sizeOf = async (response: Response, format: string) => {
  const meta = readImageMeta(await bytesOf(response), format)
  return [meta.width, meta.height]
}

describe("the endpoint, in process", () => {
  let dir: string
  let transforms = 0
  const store = new Map<string, Uint8Array>()
  const counted: ImageTransform = (...args) => {
    transforms++
    return transformImage(...args)
  }
  const endpointOf = (endpoint: Partial<ImageEndpointOptions> = {}, extra: Partial<EndpointEnvironment> = {}) => {
    const answer = createImageEndpoint({
      options: {
        baseURL: "/",
        widths: [320, 640],
        domains: ["images.example.com"],
        alias: { "/cms": "https://cms.example.com/uploads" },
      },
      sources: {},
      endpoint: { dev: true, dirs: [dir], assets: false, maxPixels: 50_000_000, maxBytes: 26_214_400, ...endpoint },
      readSource: readFromDirs([dir]),
      readAsset: async () => undefined,
      cache: () => ({
        getItemRaw: async (key) => store.get(key),
        setItemRaw: async (key, value) => void store.set(key, value),
      }),
      transform: counted,
      ...extra,
    })
    return (path: string, init?: RequestInit) => answer(new Request(`http://localhost${path}`, init))
  }

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-image-endpoint-"))
    await mkdir(join(dir, "photos"))
    await mkdir(join(dir, ".private"))
    await writeFile(join(dir, "a.png"), PHOTO)
    await writeFile(join(dir, ".private/b.png"), PHOTO)
    await writeFile(join(dir, "logo.svg"), SVG)
    await writeFile(join(dir, "notes.txt"), "not an image")
    await writeFile(join(dir, "fake.png"), "not an image")
    await writeFile(join(dir, "huge.png"), png(20000, 20000, new Uint8Array(deflateSync(new Uint8Array(64)))))
    await writeFile(join(dir, "broken.png"), png(64, 64, new Uint8Array([1, 2, 3, 4])))
    await writeFile(join(dir, "photos/c.png"), png(400, 400))
  })

  afterAll(() => rm(dir, { recursive: true, force: true }))

  test("a PNG is resized to 320 wide and encoded as WebP, then served from the cache by the full key", async () => {
    const get = endpointOf()
    const before = transforms
    const first = await get("/_hamur/image/w_320/a.png.webp")
    expect(first.status).toBe(200)
    expect(first.headers.get("content-type")).toBe("image/webp")
    expect(first.headers.get("cache-control")).toBe("no-cache")
    expect(first.headers.get("x-content-type-options")).toBe("nosniff")
    const body = await bytesOf(first)
    expect(readImageMeta(body, "webp")).toMatchObject({ width: 320, height: 160, format: "webp" })
    const second = await get("/_hamur/image/w_320/a.png.webp")
    expect(await bytesOf(second)).toEqual(body)
    expect(second.headers.get("etag")).toBe(first.headers.get("etag"))
    expect(transforms - before).toBe(1)
    await get("/_hamur/image/q_50,w_320/a.png.webp")
    expect(transforms - before).toBe(2)
  })

  test("two requests for one new variant at once run one transform", async () => {
    const get = endpointOf()
    const before = transforms
    const [a, b] = await Promise.all([get("/_hamur/image/w_640/a.png.png"), get("/_hamur/image/w_640/a.png.png")])
    expect([a.status, b.status]).toEqual([200, 200])
    expect(transforms - before).toBe(1)
  })

  test("If-None-Match with the etag answers 304, HEAD answers the headers without a body", async () => {
    const get = endpointOf()
    const etag = (await get("/_hamur/image/w_320/a.png.webp")).headers.get("etag")!
    expect(etag).toMatch(/^"image:[0-9a-f]{16}"$/)
    const cached = await get("/_hamur/image/w_320/a.png.webp", { headers: { "if-none-match": `"other", W/${etag}` } })
    expect([cached.status, await cached.text()]).toEqual([304, ""])
    const head = await get("/_hamur/image/w_320/a.png.webp", { method: "HEAD" })
    expect([head.status, head.headers.get("content-type"), await head.text()]).toEqual([200, "image/webp", ""])
  })

  test("the output format is the extension, the type its media type", async () => {
    const get = endpointOf()
    const jpeg = await get("/_hamur/image/q_80,w_320/a.png.jpg")
    expect(jpeg.headers.get("content-type")).toBe("image/jpeg")
    expect(await sizeOf(jpeg, "jpg")).toEqual([320, 160])
    const plain = await get("/_hamur/image/_/a.png.png")
    expect(plain.headers.get("content-type")).toBe("image/png")
    expect(await sizeOf(plain, "png")).toEqual([1000, 500])
  })

  test("fit_fill stretches, fit_inside fits within, fit_outside covers the box at the source's aspect, rot turns first", async () => {
    const get = endpointOf()
    expect(await sizeOf(await get("/_hamur/image/fit_fill,h_100,w_320/a.png.png"), "png")).toEqual([320, 100])
    expect(await sizeOf(await get("/_hamur/image/fit_inside,h_100,w_320/a.png.png"), "png")).toEqual([200, 100])
    expect(await sizeOf(await get("/_hamur/image/fit_outside,h_200,w_320/a.png.png"), "png")).toEqual([400, 200])
    expect(await sizeOf(await get("/_hamur/image/rot_90,w_320/a.png.png"), "png")).toEqual([320, 640])
    expect(await sizeOf(await get("/_hamur/image/fit_outside,h_320,rot_90,w_320/a.png.png"), "png")).toEqual([320, 640])
    expect(await sizeOf(await get("/_hamur/image/flip,flop,w_320/a.png.png"), "png")).toEqual([320, 160])
  })

  test("a width is image.widths or the source's own width; a smaller source is not enlarged", async () => {
    const get = endpointOf()
    const refused = await get("/_hamur/image/w_1234/a.png.webp")
    expect([refused.status, await refused.text()]).toEqual([
      400,
      "image: width 1234 is not an allowed size (image.widths, or the source's own width)",
    ])
    expect(refused.headers.get("content-type")).toBe("text/plain; charset=utf-8")
    expect(await sizeOf(await get("/_hamur/image/w_1000/a.png.webp"), "webp")).toEqual([1000, 500])
    expect(await sizeOf(await get("/_hamur/image/w_640/photos/c.png.webp"), "webp")).toEqual([400, 400])
  })

  test("each refusal answers its status and message, and none answers a source's own bytes", async () => {
    const get = endpointOf()
    const cases: Array<[string, number, string]> = [
      ["/_hamur/image/w_320/..%2Fsecret.png.webp", 400, "image: source path escapes the source dir"],
      ["/_hamur/image/w_320/missing.png.webp", 404, 'image: source "/missing.png" not found'],
      ["/_hamur/image/w_320/photos.webp", 404, 'image: source "/photos" not found'],
      ["/_hamur/image/w_320/.private/b.png.webp", 404, 'image: source "/.private/b.png" not found'],
      [
        "/_hamur/image/w_320/logo.svg.webp",
        400,
        "image: source is SVG, which this endpoint does not transform; link it directly",
      ],
      ["/_hamur/image/w_320/notes.txt.webp", 404, 'image: source "/notes.txt" not found'],
      ["/_hamur/image/w_320/fake.png.webp", 400, "image: source is not a JPEG, PNG or WebP image"],
      ["/_hamur/image/w_320/huge.png.webp", 413, "image: source exceeds image.maxPixels"],
      ["/_hamur/image/w_320/broken.png.webp", 400, "image: source could not be decoded"],
      [
        "/_hamur/image/fit_cover,h_100,w_320/a.png.webp",
        400,
        'image: fit "cover" is not made here (fill, inside, outside)',
      ],
      ["/_hamur/image/w_320/a.png.gif", 400, 'image: output extension ".gif" is not made here (jpg, png, webp)'],
      ["/_hamur/image/w_320/_https/evil.test/a.png.webp", 403, "image: remote host evil.test is not in image.domains"],
      [
        "/_hamur/image/w_320/_http/images.example.com/a.png.webp",
        403,
        "image: remote host images.example.com is not in image.domains",
      ],
      [
        "/_hamur/image/w_320/_https/cms.example.com/uploadsX/a.png.webp",
        403,
        "image: remote host cms.example.com is not in image.domains",
      ],
      [
        "/_hamur/image/w_320/_hamur/image/w_320/a.png.webp.webp",
        404,
        'image: source "/_hamur/image/w_320/a.png.webp" not found',
      ],
    ]
    for (const [path, status, message] of cases) {
      const response = await get(path)
      expect([path, response.status, await response.text()]).toEqual([path, status, message])
    }
  })

  test("a built server answers only the sources the build listed, caches a pinned URL immutable and reads an asset URL", async () => {
    const sources: ImageSources = { "/a.png": [1000, 500, "png", V] }
    const get = endpointOf(
      { dev: false, dirs: [] },
      { sources, readAsset: async (path) => (path === "_hamur/hero-1a2b.png" ? PHOTO : undefined) },
    )
    const plain = await get("/_hamur/image/w_320/a.png.webp")
    expect([plain.status, plain.headers.get("cache-control")]).toEqual([200, "public, max-age=3600"])
    const pinned = await get(`/_hamur/image/v_${V},w_320/a.png.webp`)
    expect([pinned.status, pinned.headers.get("cache-control")]).toEqual([200, "public, max-age=31536000, immutable"])
    const stale = await get("/_hamur/image/v_00000000,w_320/a.png.webp")
    expect([stale.status, await stale.text()]).toEqual([404, 'image: source "/a.png" has no version v_00000000'])
    const etag = plain.headers.get("etag")!
    expect((await get("/_hamur/image/w_320/a.png.webp", { headers: { "if-none-match": etag } })).status).toBe(304)
    expect((await get("/_hamur/image/w_320/gone.png.webp", { headers: { "if-none-match": etag } })).status).toBe(404)
    expect((await get("/_hamur/image/w_1000/a.png.webp")).status).toBe(200)
    expect((await get("/_hamur/image/w_640/photos/c.png.webp")).status).toBe(404)
    const asset = await get("/_hamur/image/w_320/_hamur/hero-1a2b.png.webp")
    expect([asset.status, asset.headers.get("cache-control")]).toEqual([200, "public, max-age=31536000, immutable"])
    expect(await sizeOf(asset, "webp")).toEqual([320, 160])
    expect((await get("/_hamur/image/w_320/_hamur/hero-9z9z.png.webp")).status).toBe(404)
  })

  test("an asset URL is a file below app.buildAssetsDir, whatever the dir is called", async () => {
    const reads: string[] = []
    const readAsset = async (path: string) => {
      reads.push(path)
      return path === "_site/hero-1a2b.png" ? PHOTO : undefined
    }
    const answer = createImageEndpoint({
      options: { baseURL: "/", widths: [320], domains: [], alias: {}, assetsDir: "_site/" },
      sources: {},
      endpoint: { dev: false, dirs: [], assets: false, maxPixels: 50_000_000, maxBytes: 26_214_400 },
      readSource: async () => undefined,
      readAsset,
      cache: () => ({ getItemRaw: async () => undefined, setItemRaw: async () => {} }),
    })
    const get = (path: string) => answer(new Request(`http://localhost${path}`))
    const asset = await get("/_hamur/image/w_320/_site/hero-1a2b.png.webp")
    expect([asset.status, asset.headers.get("cache-control")]).toEqual([200, "public, max-age=31536000, immutable"])
    expect(await sizeOf(asset, "webp")).toEqual([320, 160])
    expect((await get("/_hamur/image/w_320/_site/hero-9z9z.png.webp")).status).toBe(404)
    reads.length = 0
    expect((await get("/_hamur/image/w_320/_hamur/hero-1a2b.png.webp")).status).toBe(404)
    expect(reads).toEqual([])
  })

  test("with image.endpoint the route is its path and an unpinned answer has its max-age", async () => {
    const sources: ImageSources = { "/a.png": [1000, 500, "png", V] }
    const answer = createImageEndpoint({
      options: { baseURL: "/", path: "img/", widths: [320], domains: [], alias: {} },
      sources,
      endpoint: { dev: false, dirs: [], assets: false, maxPixels: 50_000_000, maxBytes: 26_214_400, maxAge: 600 },
      readSource: readFromDirs([dir]),
      readAsset: async () => undefined,
      cache: () => ({ getItemRaw: async () => undefined, setItemRaw: async () => {} }),
    })
    const get = (path: string) => answer(new Request(`http://localhost${path}`))
    const plain = await get("/img/w_320/a.png.webp")
    expect([plain.status, plain.headers.get("cache-control")]).toEqual([200, "public, max-age=600"])
    expect((await get(`/img/v_${V},w_320/a.png.webp`)).headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    )
    expect((await get("/_hamur/image/w_320/a.png.webp")).status).toBe(404)
    expect((await get("/img/w_320/img/w_320/a.png.webp.webp")).status).toBe(404)
  })

  test("under hamur dev an asset URL source is tagged by its bytes, so an edit gets a new etag", async () => {
    let asset: Uint8Array = PHOTO
    const get = endpointOf({}, { readAsset: async (path) => (path === "_hamur/hero.png" ? asset : undefined) })
    const first = await get("/_hamur/image/w_320/_hamur/hero.png.webp")
    expect([first.status, first.headers.get("cache-control")]).toEqual([200, "no-cache"])
    asset = png(640, 640)
    const second = await get("/_hamur/image/w_320/_hamur/hero.png.webp", {
      headers: { "if-none-match": first.headers.get("etag")! },
    })
    expect(second.status).toBe(200)
    expect(await sizeOf(second, "webp")).toEqual([320, 320])
  })

  test("failed cache reads still serve transformed images and share one warning with failed writes", async () => {
    const warnings: string[] = []
    const get = endpointOf(
      {},
      {
        cache: () => ({
          getItemRaw: async () => Promise.reject(new Error("offline")),
          setItemRaw: async () => Promise.reject(new Error("write failed")),
        }),
        warn: (message) => void warnings.push(message),
      },
    )
    for (const width of [320, 640]) {
      const response = await get(`/_hamur/image/w_${width}/a.png.webp`)
      expect(response.status).toBe(200)
      expect((await sizeOf(response, "webp"))[0]).toBe(width)
    }
    expect(warnings).toEqual([
      "[image] a transformed image could not be cached; each request transforms again: offline",
    ])
  })

  test("a cache that cannot be written still answers the image, with one warning", async () => {
    const warnings: string[] = []
    const get = endpointOf(
      {},
      {
        cache: () => ({
          getItemRaw: async () => undefined,
          setItemRaw: async () => Promise.reject(new Error("disk full")),
        }),
        warn: (message) => void warnings.push(message),
      },
    )
    expect((await get("/_hamur/image/w_320/a.png.webp")).status).toBe(200)
    expect((await get("/_hamur/image/w_640/a.png.webp")).status).toBe(200)
    expect(warnings).toEqual([
      "[image] a transformed image could not be cached; each request transforms again: disk full",
    ])
  })

  test("a path below image.sources.blob.prefix is never looked up on disk", async () => {
    const response = await endpointOf({ blobPrefix: "/photos/" })("/_hamur/image/w_320/photos/c.png.webp")
    expect([response.status, await response.text()]).toEqual([404, 'image: blob "c.png" not found'])
  })
})

describe("the bun preset", () => {
  let fixture: Fixture
  let ownDir: Fixture

  beforeAll(async () => {
    ;[fixture, ownDir] = await Promise.all([
      buildFixture("image-endpoint", {
        preset: "bun",
        serve: "bun",
        prepare: async (root) => {
          await mkdir(join(root, "public"), { recursive: true })
          await writeFile(join(root, "public/a.png"), PHOTO)
          await writeFile(join(root, "public/logo.svg"), SVG)
        },
      }),
      buildFixture("image-endpoint", {
        preset: "bun",
        serve: "bun",
        config: { use: [image({ widths: [320, 640], dir: "images" })] },
        prepare: async (root) => {
          await mkdir(join(root, "images/team"), { recursive: true })
          await writeFile(join(root, "images/team/b.png"), PHOTO)
        },
      }),
    ])
  }, 120_000)

  afterAll(async () => {
    await Promise.all([fixture?.close(), ownDir?.close()])
  })

  test("/_hamur/image/w_320/a.png.webp answers a WebP 320 wide, the same bytes again, and the cache headers", async () => {
    const first = await fixture.fetch("/_hamur/image/w_320/a.png.webp")
    expect([first.status, first.headers.get("content-type"), first.headers.get("cache-control")]).toEqual([
      200,
      "image/webp",
      "public, max-age=3600",
    ])
    const body = await bytesOf(first)
    expect(readImageMeta(body, "webp")).toMatchObject({ width: 320, height: 160, format: "webp" })
    const second = await fixture.fetch("/_hamur/image/w_320/a.png.webp")
    expect(second.headers.get("etag")).toBe(first.headers.get("etag"))
    expect(await bytesOf(second)).toEqual(body)
    const revalidated = await fixture.fetch("/_hamur/image/w_320/a.png.webp", {
      headers: { "if-none-match": first.headers.get("etag")! },
    })
    expect(revalidated.status).toBe(304)
    const pinned = await fixture.fetch(`/_hamur/image/v_${V},w_320/a.png.webp`)
    expect([pinned.status, pinned.headers.get("cache-control")]).toEqual([200, "public, max-age=31536000, immutable"])
  })

  test("a width outside image.widths, an SVG source and a path out of the source dir are refused", async () => {
    const width = await fixture.fetch("/_hamur/image/w_1234/a.png.webp")
    expect([width.status, await width.text()]).toEqual([
      400,
      "image: width 1234 is not an allowed size (image.widths, or the source's own width)",
    ])
    const svg = await fixture.fetch("/_hamur/image/w_320/logo.svg.webp")
    expect([svg.status, await svg.text()]).toEqual([
      400,
      "image: source is SVG, which this endpoint does not transform; link it directly",
    ])
    const escape = await fixture.fetch("/_hamur/image/w_320/..%2Fpackage.json.webp")
    expect([escape.status, await escape.text()]).toEqual([400, "image: source path escapes the source dir"])
  })

  test("image.dir outside public/ is served from the server's own copy and stays out of .output/public", async () => {
    const response = await ownDir.fetch("/_hamur/image/w_320/team/b.png.png")
    expect([response.status, response.headers.get("content-type")]).toEqual([200, "image/png"])
    expect(readImageMeta(await bytesOf(response), "png")).toMatchObject({ width: 320, height: 160 })
    expect(await Bun.file(join(ownDir.root, ".output/public/team/b.png")).exists()).toBe(false)
  })
})
