import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { deflateSync } from "node:zlib"
import { readImageMeta } from "hamur/kit"
import { buildFixture, type Fixture } from "../../../../tests/utils/app.ts"
import image from "../index.ts"
import { collectImageUrls, sourceUrls } from "./variants.ts"

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, Bun.hash.crc32(out.subarray(4, 8 + data.length)))
  return out
}

function png(width: number, height: number): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header[8] = 8
  header[9] = 2
  const stride = width * 3 + 1
  const rows = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) rows.set([x & 255, y & 255, 128], y * stride + 1 + x * 3)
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

const PAGE = `import { getSizes } from "@hamur/image/html";

export default function Home(): string {
  const { src, srcset } = getSizes("/a.jpg", { width: 300 });
  return \`<img src="\${src}" srcset="\${srcset}" width="300">\`;
}
`

const open = (preset: string, options: Record<string, unknown> = {}): Promise<Fixture> =>
  buildFixture("image-endpoint", {
    preset,
    config: { prerender: { routes: ["/"] }, use: [image(options)] },
    prepare: async (root) => {
      await mkdir(join(root, "public"), { recursive: true })
      await writeFile(join(root, "public/a.jpg"), await new Bun.Image(png(1000, 500)).jpeg().bytes())
      await writeFile(join(root, "app/pages/index.ts"), PAGE)
    },
  })

let first: Fixture
let second: Fixture

beforeAll(async () => {
  ;[first, second] = await Promise.all([open("node"), open("node")])
}, 120_000)

afterAll(async () => {
  await Promise.all([first?.close(), second?.close()])
})

async function variantsOf(fixture: Fixture): Promise<string[]> {
  return collectImageUrls(await fixture.html("/"), "/")
}

test("the srcset widths of an Img are written at build as WebP and every URL answers 200 from the static files", async () => {
  const urls = await variantsOf(first)
  expect(urls.length).toBeGreaterThan(1)
  for (const url of urls) {
    const response = await first.fetch(url)
    expect([url, response.status, response.headers.get("content-type")]).toEqual([url, 200, "image/webp"])
    const width = Number(/w_(\d+)/.exec(url)![1])
    expect(readImageMeta(new Uint8Array(await response.arrayBuffer()), "webp")).toMatchObject({ width, format: "webp" })
  }
})

test("two builds write identical bytes", async () => {
  const urls = await variantsOf(first)
  expect(await variantsOf(second)).toEqual(urls)
  for (const url of urls) {
    const [a, b] = await Promise.all([first.fetch(url), second.fetch(url)])
    expect(new Uint8Array(await a.arrayBuffer())).toEqual(new Uint8Array(await b.arrayBuffer()))
  }
})

test("a variant that was not generated answers 404 on the node preset", async () => {
  const response = await first.fetch("/_hamur/image/w_640/a.jpg.png")
  expect([response.status, await response.text()]).toEqual([
    404,
    "image variant not generated at build; add its source to image.prerender or use a provider",
  ])
})

test("image.prerender writes every width of a source glob and a missing source fails the build naming where it was asked", async () => {
  const fixture = await open("node", { widths: [320, 640], prerender: ["/*.jpg"] })
  try {
    const v = /v_([0-9a-f]{8})/.exec((await variantsOf(fixture))[0]!)![1]
    for (const width of [320, 640, 1000]) {
      const response = await fixture.fetch(`/_hamur/image/v_${v},w_${width}/a.jpg.webp`)
      expect([width, response.status]).toEqual([width, 200])
    }
  } finally {
    await fixture.close()
  }
  await expect(open("node", { widths: [320, 640], prerender: ["/missing.jpg"] })).rejects.toThrow(
    'image: image.prerender "/missing.jpg": source "/missing.jpg" not found',
  )
})

test("collectImageUrls reads src, srcset, imagesrcset, a preload href and style url() with entities decoded", () => {
  const html = [
    `<img src="/_hamur/image/q_75,w_320/a.jpg.webp" srcset="/_hamur/image/q_75,w_320/a.jpg.webp 320w, /_hamur/image/q_75,w_640/a.jpg.webp 640w">`,
    `<link rel="preload" as="image" href="/_hamur/image/w_64/b.png.png" imagesrcset="/_hamur/image/w_64/b.png.png 1x">`,
    `<div style="background:url(&quot;/_hamur/image/w_1024/c.jpg.webp&quot;)"></div>`,
    `<img src="/_hamur/image/w_384/_https/cdn.test/u.png.webp?a=1&amp;b=2"><img src="/other.png">`,
  ].join("")
  expect(collectImageUrls(html, "/")).toEqual([
    "/_hamur/image/q_75,w_320/a.jpg.webp",
    "/_hamur/image/q_75,w_640/a.jpg.webp",
    "/_hamur/image/w_64/b.png.png",
    "/_hamur/image/w_1024/c.jpg.webp",
    "/_hamur/image/w_384/_https/cdn.test/u.png.webp?a=1&b=2",
  ])
})

test("sourceUrls carries the hamur provider's own quality, rotation and mirrors in the order of its URLs", () => {
  expect(
    sourceUrls(
      "a.jpg",
      [320, 200, "jpeg", "3f9a01c2"],
      {
        widths: [320],
        format: ["webp"],
        quality: 80,
        providers: { hamur: { builtIn: "hamur", options: {}, modifiers: { quality: 60, rotate: 90, flop: true } } },
      },
      "/",
    ),
  ).toEqual(["/_hamur/image/flop,q_60,rot_90,v_3f9a01c2,w_320/a.jpg.webp"])
})

test("sourceUrls and collectImageUrls follow image.endpoint.path", () => {
  expect(
    sourceUrls(
      "a.jpg",
      [320, 200, "jpeg", "3f9a01c2"],
      { widths: [320], format: ["webp"], endpoint: { path: "/img/", maxAge: 3600 } },
      "/shop/",
    ),
  ).toEqual(["/shop/img/v_3f9a01c2,w_320/a.jpg.webp"])
  expect(
    collectImageUrls(
      '<img src="/shop/img/w_320/a.jpg.webp"><img src="/shop/_hamur/image/w_320/b.jpg.webp">',
      "/shop/",
      "img/",
    ),
  ).toEqual(["/shop/img/w_320/a.jpg.webp"])
})

test("sourceUrls lists the widths up to the source's own, in each format the hamur provider makes", () => {
  expect(
    sourceUrls(
      "p/a b.jpg",
      [700, 400, "jpeg", "3f9a01c2"],
      { widths: [320, 640, 1024], format: ["webp", "avif", "png"], quality: 80 },
      "/",
    ),
  ).toEqual([
    "/_hamur/image/q_80,v_3f9a01c2,w_320/p/a%20b.jpg.webp",
    "/_hamur/image/q_80,v_3f9a01c2,w_320/p/a%20b.jpg.png",
    "/_hamur/image/q_80,v_3f9a01c2,w_640/p/a%20b.jpg.webp",
    "/_hamur/image/q_80,v_3f9a01c2,w_640/p/a%20b.jpg.png",
    "/_hamur/image/q_80,v_3f9a01c2,w_700/p/a%20b.jpg.webp",
    "/_hamur/image/q_80,v_3f9a01c2,w_700/p/a%20b.jpg.png",
  ])
})
