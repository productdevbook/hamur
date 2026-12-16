import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../../tests/utils/app.ts"
import image from "./index.ts"

const ONE_PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64",
)

const PAGE = `import { getSizes } from "@hamur/image/html";
export default () => \`<img src="\${getSizes("/a.png", { width: 300 }).src}">\`;
`

const open = (preset: string, extra: Record<string, unknown> = {}): Promise<Fixture> =>
  buildFixture("image-endpoint", {
    preset,
    config: { use: [image({ endpoint: { path: "/img/", maxAge: 600 } })], ...extra },
    prepare: async (root) => {
      await mkdir(join(root, "public"), { recursive: true })
      await Bun.write(join(root, "public/a.png"), await new Bun.Image(ONE_PIXEL).resize(700, 350).png().bytes())
      await Bun.write(join(root, "app/pages/index.ts"), PAGE)
    },
  })

const srcOf = (html: string): string => /<img src="([^"]+)"/.exec(html)![1]!

describe("image.endpoint on a preset that transforms at run time", () => {
  let app: Fixture
  beforeAll(async () => {
    app = await open("bun")
  }, 120_000)
  afterAll(() => app?.close())

  test("the provider writes the route of image.endpoint.path, which answers with its max-age, and /_hamur/image/ is not served", async () => {
    const src = srcOf(await app.html("/"))
    expect(src).toMatch(/^\/img\/v_[0-9a-f]{8},w_\d+\/a\.png\.webp$/)
    const pinned = await app.fetch(src)
    expect([pinned.status, pinned.headers.get("cache-control")]).toEqual([200, "public, max-age=31536000, immutable"])
    const plain = await app.fetch("/img/w_320/a.png.webp")
    expect([plain.status, plain.headers.get("cache-control")]).toEqual([200, "public, max-age=600"])
    expect((await app.fetch("/_hamur/image/w_320/a.png.webp")).status).not.toBe(200)
  })
})

test("on a preset that transforms at build, the variants are written below image.endpoint.path and a missing one answers 404", async () => {
  const app = await open("node", { prerender: { routes: ["/"] } })
  try {
    const src = srcOf(await app.html("/"))
    expect(src.startsWith("/img/")).toBe(true)
    expect((await app.fetch(src)).status).toBe(200)
    const missing = await app.fetch("/img/w_640/a.png.png")
    expect([missing.status, await missing.text()]).toEqual([
      404,
      "image variant not generated at build; add its source to image.prerender or use a provider",
    ])
  } finally {
    await app.close()
  }
}, 120_000)
