import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { readImageMeta } from "../../../packages/hamur/src/kit/index.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const text = (value: string): number[] => [...value].map((char) => char.charCodeAt(0))
const PNG: Uint8Array<ArrayBuffer> = new Uint8Array([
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
  1,
  44,
  0,
  0,
  0,
  200,
  8,
  6,
  0,
  0,
  0,
])
const jpeg = (width: number, height: number, orientation: number): Uint8Array<ArrayBuffer> =>
  new Uint8Array([
    0xff,
    0xd8,
    0xff,
    0xe1,
    0,
    34,
    ...text("Exif"),
    0,
    0,
    ...text("MM"),
    0,
    42,
    0,
    0,
    0,
    8,
    0,
    1,
    0x01,
    0x12,
    0,
    3,
    0,
    0,
    0,
    1,
    0,
    orientation,
    0,
    0,
    0,
    0,
    0,
    0,
    0xff,
    0xc0,
    0,
    17,
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
  ])

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("image-meta-html", {
    prepare: async (root) => {
      await writeFile(join(root, "app/hero.png"), PNG)
      await writeFile(join(root, "app/photo.jpg"), jpeg(40, 30, 6))
      await mkdir(join(root, "public"), { recursive: true })
      await writeFile(join(root, "public/rotated.jpg"), jpeg(80, 20, 8))
    },
  })
})

afterAll(() => fixture.close())

test("a page renders the ?meta values, src is the plain import's URL, and a rotated JPEG has its size swapped", async () => {
  const html = await fixture.html("/")
  const rendered = JSON.parse(/<pre id="meta">(.*?)<\/pre>/s.exec(html)![1]!) as {
    hero: { src: string }
    photo: unknown
    same: boolean
  }
  expect(rendered.hero).toEqual({
    src: expect.stringMatching(/^\/_hamur\/hero-[a-z0-9]+\.png$/),
    width: 300,
    height: 200,
    format: "png",
  })
  expect(rendered.photo).toEqual({
    src: expect.stringMatching(/^\/_hamur\/photo-[a-z0-9]+\.jpg$/),
    width: 30,
    height: 40,
    format: "jpeg",
  })
  expect(rendered.same).toBe(true)
  expect((await fixture.fetch(rendered.hero.src)).status).toBe(200)
})

test("a server route answers the same ?meta value", async () => {
  const meta = await fixture.json<{ src: string; width: number; height: number; format: string }>("/api/meta")
  expect(meta).toEqual({
    src: expect.stringMatching(/^\/_hamur\/hero-[a-z0-9]+\.png$/),
    width: 300,
    height: 200,
    format: "png",
  })
  const html = await fixture.html("/")
  expect(html).toContain(JSON.stringify(meta.src).slice(1, -1))
})

test("readImageMeta reads a file of public/", async () => {
  const bytes = new Uint8Array(await Bun.file(join(fixture.root, "public/rotated.jpg")).arrayBuffer())
  expect(readImageMeta(bytes, "jpg", "public/rotated.jpg")).toEqual({ width: 20, height: 80, format: "jpeg" })
  expect(() => readImageMeta(bytes, "png", "public/rotated.jpg")).toThrow(
    "public/rotated.jpg: HAMUR_E1454 not a PNG file (no IHDR chunk)",
  )
})
