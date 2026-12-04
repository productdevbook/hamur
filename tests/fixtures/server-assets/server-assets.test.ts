import { afterAll, describe, expect, test } from "bun:test"
import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const BIG = new Uint8Array(2 * 1024 * 1024).map((_, index) => 32 + (index % 90))
const prepare = (root: string) => writeFile(join(root, "server/assets/big.bin"), BIG)
const fixtures: Fixture[] = []

afterAll(async () => {
  for (const fixture of fixtures) await fixture.close()
})

async function bytes(fixture: Fixture, path: string): Promise<Uint8Array> {
  const response = await fixture.fetch(path)
  expect(response.status).toBe(200)
  return new Uint8Array(await response.arrayBuffer())
}

async function expectAssets(fixture: Fixture): Promise<void> {
  expect(await (await fixture.fetch("/api/asset/server/data.json")).text()).toBe('{"answer":42}')
  expect(await (await fixture.fetch("/api/asset/server/nested/note.txt")).text()).toBe("nested text")
  expect(await (await fixture.fetch("/api/asset/icons/logo.txt")).text()).toBe("icon bytes")
  expect(await bytes(fixture, "/api/asset/server/big.bin")).toEqual(BIG)
  expect((await fixture.fetch("/api/asset/server/missing.txt")).status).toBe(404)
}

describe.each(["bun", "node"])("%s preset", (preset) => {
  let fixture: Fixture
  test("builds", async () => {
    fixture = await buildFixture("server-assets", { preset, prepare })
    fixtures.push(fixture)
  })

  test("a route answers the bytes of each file, in the app's mount and the module's", async () => {
    await expectAssets(fixture)
  })

  test("getItem parses JSON and gives text; getKeys lists with ':'", async () => {
    expect(await fixture.json("/api/item/server/data.json")).toEqual({ value: { answer: 42 } })
    expect(await fixture.json("/api/item/server/nested/note.txt")).toEqual({ value: "nested text" })
    expect(await fixture.json("/api/keys/server")).toEqual(["big.bin", "data.json", "nested:note.txt"])
    expect(await fixture.json("/api/keys/icons")).toEqual(["logo.txt"])
  })

  test("every write throws TypeError: assets:<name> is read-only", async () => {
    expect(await fixture.json("/api/write/icons")).toEqual(Array(4).fill("TypeError: assets:icons is read-only"))
  })

  test("the 2 MB file is copied beside the server bundle, not inlined in it", async () => {
    const server = join(fixture.root, ".output/server")
    expect(new Uint8Array(await readFile(join(server, "assets/server/big.bin")))).toEqual(BIG)
    const files = [
      join(server, "index.mjs"),
      ...(await readdir(join(server, "chunks"))).map((name) => join(server, "chunks", name)),
    ]
    for (const file of files) expect(Bun.file(file).size).toBeLessThan(BIG.length)
  })

  test("readAsset answers the bytes of an imported file, 404 for a missing one", async () => {
    const url = await (await fixture.fetch("/api/font-url")).text()
    expect(url).toMatch(/^\/_hamur\/mono-[0-9a-f]{8}\.woff2$/)
    expect(await (await fixture.fetch("/api/font")).text()).toBe("FONTBYTES")
    expect(await (await fixture.fetch("/api/font-missing")).text()).toBe("404")
  })
})

describe("served over HTTP", () => {
  test("the built bun server reads copied files from its own folder", async () => {
    const fixture = await buildFixture("server-assets", { preset: "bun", serve: "bun", prepare })
    fixtures.push(fixture)
    await expectAssets(fixture)
    expect(await (await fixture.fetch("/api/font")).text()).toBe("FONTBYTES")
  })

  test("the built node server reads copied files from its own folder", async () => {
    const fixture = await buildFixture("server-assets", { preset: "node", serve: "node", prepare })
    fixtures.push(fixture)
    await expectAssets(fixture)
    expect(await (await fixture.fetch("/api/font")).text()).toBe("FONTBYTES")
  })
})

describe("cloudflare preset", () => {
  test("every file is inlined, and readAsset goes through the assets binding", async () => {
    const fixture = await buildFixture("server-assets", { preset: "cloudflare", prepare })
    fixtures.push(fixture)
    const entry = await readFile(join(fixture.root, ".output/server/index.mjs"), "utf8")
    expect(entry.length).toBeGreaterThan(2 * 1024 * 1024)
    const worker = (await import(join(fixture.root, ".output/server/index.mjs"))).default
    const publicDir = join(fixture.root, ".output/public")
    const ASSETS = {
      fetch: async (request: Request) => {
        const file = Bun.file(join(publicDir, new URL(request.url).pathname))
        return (await file.exists()) ? new Response(file) : new Response(null, { status: 404 })
      },
    }
    const call = (path: string) =>
      worker.fetch(new Request(new URL(path, "http://localhost")), { ASSETS }) as Promise<Response>
    expect(await (await call("/api/asset/server/data.json")).text()).toBe('{"answer":42}')
    expect(new Uint8Array(await (await call("/api/asset/server/big.bin")).arrayBuffer())).toEqual(BIG)
    expect(await (await call("/api/asset/icons/logo.txt")).text()).toBe("icon bytes")
    expect(await (await call("/api/font")).text()).toBe("FONTBYTES")
    expect(await (await call("/api/font-missing")).text()).toBe("404")
    await expect(readdir(join(fixture.root, ".output/server/assets"))).rejects.toThrow()
  })
})

describe("static preset", () => {
  test("a prerendered route holds each file's bytes", async () => {
    const fixture = await buildFixture("server-assets", {
      preset: "static",
      prepare,
      config: {
        prerender: {
          routes: [
            "/api/asset/server/data.json",
            "/api/asset/server/big.bin",
            "/api/asset/icons/logo.txt",
            "/api/font",
          ],
        },
      },
    })
    fixtures.push(fixture)
    expect(await (await fixture.fetch("/api/asset/server/data.json")).text()).toBe('{"answer":42}')
    expect(await bytes(fixture, "/api/asset/server/big.bin")).toEqual(BIG)
    expect(await (await fixture.fetch("/api/asset/icons/logo.txt")).text()).toBe("icon bytes")
    expect(await (await fixture.fetch("/api/font")).text()).toBe("FONTBYTES")
  })
})

describe("vercel and netlify presets", () => {
  test("large files ride in the function folder, and readAsset fetches the URL from the request's origin", async () => {
    const vercel = await buildFixture("server-assets", { preset: "vercel", prepare })
    fixtures.push(vercel)
    const func = join(vercel.root, ".vercel/output/functions/__hamur.func")
    expect(new Uint8Array(await readFile(join(func, "assets/server/big.bin")))).toEqual(BIG)
    await expectAssets(vercel)

    const real = globalThis.fetch
    const asked: string[] = []
    globalThis.fetch = (async (input: Request | URL | string) => {
      asked.push(String(input))
      return new Response("FONTBYTES")
    }) as typeof fetch
    try {
      process.env.VERCEL_URL = "app.vercel.test"
      const forged = await vercel.fetch("/api/font", {
        headers: { host: "evil.example", "x-forwarded-host": "evil.example" },
      })
      expect(await forged.text()).toBe("FONTBYTES")
      delete process.env.VERCEL_URL
      expect((await vercel.fetch("/api/font")).status).toBe(500)
    } finally {
      delete process.env.VERCEL_URL
      globalThis.fetch = real
    }
    expect(asked).toHaveLength(1)
    expect(asked[0]).toMatch(/^https:\/\/app\.vercel\.test\/_hamur\/mono-[0-9a-f]{8}\.woff2$/)

    const netlify = await buildFixture("server-assets", { preset: "netlify", prepare })
    fixtures.push(netlify)
    const app = join(netlify.root, ".netlify/v1/functions/server")
    expect(new Uint8Array(await readFile(join(app, "app/assets/server/big.bin")))).toEqual(BIG)
    expect(await readFile(join(app, "server.mjs"), "utf8")).toContain('"includedFiles":["app/assets/**"]')
    await expectAssets(netlify)
  })
})
