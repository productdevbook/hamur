import { afterAll, beforeAll, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const jpeg = (width: number, height: number): Uint8Array<ArrayBuffer> =>
  new Uint8Array([
    0xff,
    0xd8,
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
    0xff,
    0xd9,
  ])
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"></svg>'

const PHOTO = jpeg(1200, 800)
const V = createHash("sha256").update(PHOTO).digest("hex").slice(0, 8)

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("image-html", {
    prepare: async (root) => {
      await mkdir(join(root, "public/photos"), { recursive: true })
      await writeFile(join(root, "public/photos/a.jpg"), PHOTO)
      await writeFile(join(root, "public/logo.svg"), SVG)
    },
  })
})

afterAll(() => fixture.close())

interface Urls {
  photo: { url: string }
  avatar: { url: string }
  remote: { url: string }
  logo: { url: string }
  sizes: { src: string; srcset: string; sizes: string; width: number; height: number }
}

test("a server route answers the URLs of the config, with the v_ hash of the public file and its own size", async () => {
  const urls = await fixture.json<Urls>("/api/image")
  expect(urls.photo).toEqual({ url: `/_hamur/image/q_75,v_${V},w_640/photos/a.jpg.webp` })
  expect(urls.avatar).toEqual({ url: `/_hamur/image/fit_outside,h_64,q_75,v_${V},w_64/photos/a.jpg.webp` })
  expect(urls.remote).toEqual({ url: "/_hamur/image/q_75,w_384/_https/images.example.com/u/1.png.webp" })
  expect(urls.logo).toEqual({ url: "/logo.svg" })
  expect(urls.sizes.sizes).toBe("(min-width: 768px) 50vw, 100vw")
  expect(urls.sizes).toMatchObject({ width: 1200, height: 800 })
  expect(urls.sizes.srcset).toContain(`/_hamur/image/q_75,v_${V},w_1200/photos/a.jpg.webp 1200w`)
})

test("a page answers the same URLs as the server route", async () => {
  const html = await fixture.html("/")
  const page = JSON.parse(/<pre id="urls">(.*?)<\/pre>/s.exec(html)![1]!) as Urls
  expect(page).toEqual(await fixture.json<Urls>("/api/image"))
})
