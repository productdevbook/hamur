import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { deflateSync } from "node:zlib"
import { buildFixture, type Fixture } from "../../../tests/utils/app.ts"
import imageModule from "./index.ts"
import type { ImageOptions } from "./types.ts"

function png(width: number, height: number): Uint8Array {
  const chunk = (type: string, data: Uint8Array) => {
    const out = Buffer.alloc(12 + data.length)
    out.writeUInt32BE(data.length, 0)
    out.write(type, 4, "latin1")
    out.set(data, 8)
    out.writeUInt32BE(Bun.hash.crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
    return out
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.alloc((width * 3 + 1) * height))),
    chunk("IEND", new Uint8Array()),
  ])
}

const basicAuth = { username: "admin", password: "a-literal-password" }
const ipRestriction = { deny: ["0.0.0.0/0", "::/0"] }
const authorization = `Basic ${btoa("admin:a-literal-password")}`
const PAGE = (src: string) => `import { getSizes } from "@hamur/image/html";
export default () => \`<img src="\${getSizes(${JSON.stringify(src)}, { width: 300 }).src}">\`;
`

const withImage = ({ image, ...config }: Record<string, unknown>) =>
  ({ ...config, use: [imageModule((image ?? {}) as ImageOptions)] }) as never

const open = (preset: string, config: Record<string, unknown>, page?: string): Promise<Fixture> =>
  buildFixture("image-endpoint", {
    preset,
    config: withImage(config),
    prepare: async (root) => {
      for (const name of ["open/a.png", "office/a.png", "office/a b.png", "network/a.png"]) {
        await mkdir(dirname(join(root, "public", name)), { recursive: true })
        await Bun.write(join(root, "public", name), png(700, 350))
      }
      await Bun.write(
        join(root, "app/pages/index.ts"),
        page === undefined ? 'export default () => "<h1>home</h1>";' : PAGE(page),
      )
    },
  })

for (const baseURL of ["/", "/shop/"])
  describe(`an image has the access of its source, under ${baseURL}`, () => {
    let app: Fixture
    const at = (path: string) => `${baseURL}_hamur/image/${path}`
    beforeAll(async () => {
      app = await open("bun", {
        app: { baseURL, scripts: false },
        routeRules: {
          "/office/**": { basicAuth },
          "/network/**": { ipRestriction },
          "/_hamur/image/**": { headers: { "cache-control": "public, max-age=60" } },
        },
      })
    }, 120_000)
    afterAll(() => app?.close())

    test("basicAuth answers 401 without credentials, also after a request that had them", async () => {
      for (const source of ["office/a.png", "%6Fffice/a.png", "office/%61.png", "office/a%20b.png"]) {
        const url = at(`w_320/${source}.webp`)
        expect([source, (await app.fetch(url)).status]).toEqual([source, 401])
        const allowed = await app.fetch(url, { headers: { authorization } })
        expect([source, allowed.status, allowed.headers.get("cache-control")]).toEqual([
          source,
          200,
          "private, no-store",
        ])
        const again = await app.fetch(url, { headers: { "if-none-match": allowed.headers.get("etag") ?? "*" } })
        expect([source, again.status]).toEqual([source, 401])
      }
    })

    test("ipRestriction answers 403", async () => {
      expect((await app.fetch(at("w_320/network/a.png.webp"))).status).toBe(403)
    })

    test("an image without a rule is public", async () => {
      const response = await app.fetch(at("w_320/open/a.png.webp"))
      expect([response.status, response.headers.get("cache-control")]).toEqual([200, "public, max-age=60"])
    })
  })

test("a cache rule on the endpoint stores no image under an access rule", async () => {
  const app = await open("bun", {
    routeRules: { "/office/**": { basicAuth }, "/_hamur/image/**": { cache: { maxAge: 60 } } },
  })
  try {
    const url = "/_hamur/image/w_320/office/a.png.webp"
    expect((await app.fetch(url)).status).toBe(401)
    await app.fetch(url, { headers: { authorization } })
    expect((await app.fetch(url)).status).toBe(401)
  } finally {
    await app.close()
  }
}, 60_000)

test("a build that writes variants fails for an image under an access rule", async () => {
  for (const [source, rule] of [
    ["/office/a.png", '"/office/**" basicAuth'],
    ["/network/a.png", '"/network/**" ipRestriction'],
  ])
    await expect(
      open(
        "node",
        {
          prerender: { routes: ["/"] },
          routeRules: { "/office/**": { basicAuth }, "/network/**": { ipRestriction } },
        },
        source,
      ),
    ).rejects.toThrow(
      `Route rule ${rule} does not protect the variants of ${source} (in /), which are public files; use the "none" provider for this image`,
    )
}, 120_000)

test.each([
  ["one rule", { "/**": { basicAuth } }],
  [
    "two rules with one password",
    { "/office/**": { basicAuth }, "/_hamur/image/**": { basicAuth: { ...basicAuth, realm: "Images" } } },
  ],
])(
  "%s over the image and its variants keeps them behind it",
  async (_, routeRules) => {
    const app = await open("node", {
      image: { widths: [320], prerender: ["/office/a.png"] },
      routeRules,
    })
    try {
      const files = [...new Bun.Glob("_hamur/image/*/office/a.png.webp").scanSync(join(app.root, ".output/public"))]
      expect(files.length).toBeGreaterThan(0)
      for (const file of files) {
        expect((await app.fetch(`/${file}`)).status).toBe(401)
        expect((await app.fetch(`/${file}`, { headers: { authorization } })).status).toBe(200)
      }
    } finally {
      await app.close()
    }
  },
  60_000,
)

test("a build for a platform's image service fails for an image under an access rule", async () => {
  for (const preset of ["vercel", "netlify"]) {
    const config = { routeRules: { "/office/**": { basicAuth } } }
    await expect(open(preset, config)).rejects.toThrow(
      `Route rule "/office/**" basicAuth does not protect /office/a%20b.png, which the ${preset} image service reads itself; move the image out of public/ or set image.provider to "none"`,
    )
    await (await open(preset, { ...config, image: { provider: "none" } })).close()
  }
}, 120_000)

test("where the platform serves files itself, a rule over the variants too does not let the build write them", async () => {
  for (const [preset, app] of [
    ["vercel", {}],
    ["netlify", {}],
    ["node", { cdnURL: "https://cdn.example.com" }],
  ] as const)
    await expect(
      open(preset, {
        app,
        image: { provider: "hamur", widths: [320], prerender: ["/office/a.png"] },
        routeRules: { "/**": { basicAuth } },
      }),
    ).rejects.toThrow(
      'Route rule "/**" basicAuth does not protect the variants of /office/a.png (in image.prerender), which are public files; use the "none" provider for this image',
    )
}, 120_000)
