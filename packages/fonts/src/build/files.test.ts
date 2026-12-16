import { afterEach, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { createFontFiles } from "./files.ts"
import { addBuildLogSink, type LogRecord } from "../../../hamur/src/log/index.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { build as runBuild } from "../../../hamur/src/build/build.ts"
import { buildFixture, type Fixture, type FixtureOptions } from "../../../../tests/utils/app.ts"
import { outputText } from "../../../../tests/utils/vite-compat.ts"
import { fixture } from "../../test/fixtures.ts"
import fonts from "../index.ts"

const GOOGLE_CSS = "https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap"
const original = globalThis.fetch
afterEach(() => {
  globalThis.fetch = original
})

function stub(fontStatus = 200): string[] {
  const asked: string[] = []
  globalThis.fetch = (async (input: Request | string | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === GOOGLE_CSS) return new Response(fixture("google-inter.css"))
    if (url.startsWith("https://fonts.gstatic.com/")) {
      asked.push(url)
      return new Response(fontStatus === 200 ? new Uint8Array(5000).fill(7) : "", { status: fontStatus })
    }
    return original(input, init)
  }) as typeof fetch
  return asked
}

async function build(options: FixtureOptions = {}): Promise<{ app: Fixture; logs: string[] }> {
  const logs: string[] = []
  const remove = addBuildLogSink({
    write: (record: LogRecord) => void logs.push(`[${record.bindings.name}] ${record.msg}`),
  })
  try {
    return { app: await buildFixture("fonts-remote", { preset: "static", ...options }), logs }
  } finally {
    remove()
  }
}

const HOSTS = /fonts\.googleapis\.com|fonts\.gstatic\.com|fonts\.bunny\.net/
const woff2 = (names: string[]) =>
  names.filter((name) => /^inter-400-normal-latin(?:-ext)?-[0-9a-z]+\.woff2$/.test(name))

describe("remote font files", () => {
  test("each file is downloaded once, hashed below _hamur/, served immutable and the output names no font host", async () => {
    const asked = stub()
    const { app } = await build()
    try {
      expect(asked).toHaveLength(2)
      const dir = join(app.root, ".output/public/_hamur")
      const text = await outputText(dir)
      expect(text).not.toMatch(HOSTS)
      expect(await app.html("/")).not.toMatch(HOSTS)
      const names = woff2(await readdir(dir))
      expect(names).toHaveLength(2)
      for (const name of names) {
        expect(existsSync(join(dir, name))).toBe(true)
        expect(text).toContain(`/_hamur/${name}`)
        const response = await app.fetch(`/_hamur/${name}`)
        expect(response.status).toBe(200)
        expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable")
      }
      const cached = (await readdir(join(app.root, "node_modules/.cache/hamur/fonts/files"))).sort()
      expect(cached).toEqual([
        "inter-400-normal-latin-ext.woff2",
        "inter-400-normal-latin-ext.woff2.json",
        "inter-400-normal-latin.woff2",
        "inter-400-normal-latin.woff2.json",
      ])
      const entry = JSON.parse(
        await readFile(
          join(app.root, "node_modules/.cache/hamur/fonts/files/inter-400-normal-latin.woff2.json"),
          "utf8",
        ),
      )
      expect(entry).toEqual({
        url: expect.stringMatching(/^https:\/\/fonts\.gstatic\.com\//),
        sha256: new Bun.CryptoHasher("sha256").update(new Uint8Array(5000).fill(7)).digest("hex"),
      })
      expect(
        (await readFile(join(app.root, "node_modules/.cache/hamur/fonts/files/inter-400-normal-latin.woff2"))).length,
      ).toBe(5000)
    } finally {
      await app.close()
    }
  }, 120_000)

  test("app.cdnURL puts the CDN in front of the font file", async () => {
    stub()
    const { app } = await build({ config: { app: { cdnURL: "https://cdn.test/" } } })
    try {
      const text = await outputText(join(app.root, ".output/public/_hamur"))
      expect(text).toMatch(/url\(["']?https:\/\/cdn\.test\/_hamur\/inter-400-normal-latin-[0-9a-z]+\.woff2/)
    } finally {
      await app.close()
    }
  }, 120_000)

  test("a failed download logs the status and keeps the remote URL", async () => {
    stub(503)
    const { app, logs } = await build()
    try {
      expect(logs.filter((line) => line.startsWith("[fonts] HAMUR_W5720 Could not download ")).sort()).toEqual([
        expect.stringMatching(
          /^\[fonts\] HAMUR_W5720 Could not download https:\/\/fonts\.gstatic\.com\/.+: 503; see \S+\/errors\/HAMUR_W5720$/,
        ),
        expect.stringMatching(
          /^\[fonts\] HAMUR_W5720 Could not download https:\/\/fonts\.gstatic\.com\/.+: 503; see \S+\/errors\/HAMUR_W5720$/,
        ),
      ])
      expect(await outputText(join(app.root, ".output/public/_hamur"))).toContain("https://fonts.gstatic.com/")
    } finally {
      await app.close()
    }
  }, 120_000)

  test("fonts.throwOnError fails the build on a failed download", async () => {
    stub(503)
    await expect(build({ config: { use: [fonts({ throwOnError: true })] } })).rejects.toThrow(
      /Could not download https:\/\/fonts\.gstatic\.com\/.+: 503/,
    )
  }, 120_000)
})

const FONTS_CACHE = "node_modules/.cache/hamur/fonts"

function offline(): string[] {
  const asked: string[] = []
  globalThis.fetch = (async (input: Request | string | URL) => {
    asked.push(String(input))
    throw new Error("offline")
  }) as unknown as typeof fetch
  return asked
}

async function clientFiles(root: string): Promise<Record<string, string>> {
  const dir = join(root, ".output/public/_hamur")
  const names = (await readdir(dir)).sort()
  return Object.fromEntries(
    await Promise.all(
      names.map(async (name) => [
        name,
        new Bun.CryptoHasher("sha256").update(await readFile(join(dir, name))).digest("hex"),
      ]),
    ),
  )
}

describe("the font cache", () => {
  test("a second build with fetch throwing writes the same CSS and font files and asks nothing", async () => {
    stub()
    const { app: first } = await build()
    try {
      const before = await clientFiles(first.root)
      expect(Object.keys(before).filter((name) => name.endsWith(".css"))).not.toHaveLength(0)
      const metas = await readdir(join(first.root, FONTS_CACHE, "meta"))
      expect(metas).toHaveLength(1)
      expect(metas[0]).toMatch(/^[0-9a-f]{64}\.json$/)
      const asked = offline()
      const { app: second } = await build({
        prepare: (root) => cp(join(first.root, FONTS_CACHE), join(root, FONTS_CACHE), { recursive: true }),
      })
      try {
        expect(asked).toEqual([])
        expect(await clientFiles(second.root)).toEqual(before)
      } finally {
        await second.close()
      }
    } finally {
      await first.close()
    }
  }, 120_000)

  test("an empty cache with no network fails with the host and the family", async () => {
    offline()
    await expect(build()).rejects.toThrow(
      '[fonts] cannot reach fonts.googleapis.com and no cached copy of "Inter" exists',
    )
  }, 120_000)

  test("a file whose bytes no longer match its entry is downloaded again", async () => {
    const asked = stub()
    const { app: first } = await build()
    try {
      await Bun.write(join(first.root, FONTS_CACHE, "files/inter-400-normal-latin.woff2"), "damaged")
      asked.length = 0
      await runBuild(await createContext({ rootDir: first.root, overrides: { preset: "static" } }))
      expect(asked).toHaveLength(1)
      expect((await readFile(join(first.root, FONTS_CACHE, "files/inter-400-normal-latin.woff2"))).length).toBe(5000)
    } finally {
      await first.close()
    }
  }, 120_000)

  test("fonts.cache: false keeps nothing below the cache dir and asks again", async () => {
    stub()
    const { app: first } = await build({ config: { use: [fonts({ cache: false })] } })
    try {
      expect(existsSync(join(first.root, FONTS_CACHE))).toBe(false)
      const asked = stub()
      await runBuild(
        await createContext({ rootDir: first.root, overrides: { preset: "static", use: [fonts({ cache: false })] } }),
      )
      expect(asked).toHaveLength(2)
    } finally {
      await first.close()
    }
  }, 120_000)
})

describe("the font cache with build.cache", () => {
  test("a hit restores the CSS and fonts without the transform; --force resolves again from the font cache only", async () => {
    stub()
    const config = { build: { cache: true } } as never
    const { app } = await build({ config })
    try {
      const before = await clientFiles(app.root)
      const overrides = { preset: "static", build: { cache: true } } as never
      const logs: string[] = []
      const remove = addBuildLogSink({ write: (record: LogRecord) => void logs.push(record.msg) })
      try {
        const asked = offline()
        await runBuild(await createContext({ rootDir: app.root, overrides }))
        expect(logs.some((line) => line.startsWith("Build cache: restored the client and server build"))).toBe(true)
        expect(await clientFiles(app.root)).toEqual(before)

        logs.length = 0
        await runBuild(await createContext({ rootDir: app.root, overrides }), { force: true })
        expect(logs.some((line) => line.startsWith("Build cache: restored"))).toBe(false)
        expect(asked).toEqual([])
        expect(await clientFiles(app.root)).toEqual(before)
        expect(existsSync(join(app.root, FONTS_CACHE, "meta"))).toBe(true)

        await rm(join(app.root, FONTS_CACHE), { recursive: true, force: true })
        await expect(runBuild(await createContext({ rootDir: app.root, overrides }), { force: true })).rejects.toThrow(
          '[fonts] cannot reach fonts.googleapis.com and no cached copy of "Inter" exists',
        )
      } finally {
        remove()
      }
    } finally {
      await app.close()
    }
  }, 180_000)
})

describe("glyph subsets", () => {
  test("a subset file is named apart from the full file and from other glyph sets, whatever the order", async () => {
    globalThis.fetch = (async () => new Response(new Uint8Array(8))) as unknown as typeof fetch
    const dir = await mkdtemp(join(tmpdir(), "fonts-glyphs-"))
    try {
      const files = createFontFiles(dir, () => {}, false)
      const face = (url: string) => [{ src: [{ url, format: "woff2" as const }], weight: "400", subset: "latin" }]
      const name = async (url: string, glyphs?: string) =>
        basename(((await files.localize("Inter", face(url), glyphs))[0]!.src[0] as { url: string }).url)
      const full = await name("https://fonts.gstatic.com/full.woff2")
      const hello = await name("https://fonts.gstatic.com/a.woff2", "Hello")
      const reversed = await name("https://fonts.gstatic.com/b.woff2", "olleH")
      const other = await name("https://fonts.gstatic.com/c.woff2", "World")
      expect(full).toBe("inter-400-normal-latin.woff2")
      expect(hello).toMatch(/^inter-400-normal-latin-g[0-9a-f]{8}\.woff2$/)
      expect(reversed.startsWith(hello.slice(0, -6))).toBe(true)
      expect(other).not.toBe(hello)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
