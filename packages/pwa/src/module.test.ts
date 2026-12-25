import { afterEach, expect, test } from "bun:test"
import { utimes } from "node:fs/promises"
import { createContext } from "../../hamur/src/build/context.ts"
import { publicSources } from "../../hamur/src/kit/assets.ts"
import { createApp, type FakeApp } from "../../../tests/utils/app.ts"
import { png } from "../../../tests/utils/png.ts"
import module from "./index.ts"
import type { PwaOptions } from "./types.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

test("the module is named pwa", () => {
  expect(module.meta).toEqual({ name: "pwa" })
})

interface Made {
  hamur: Awaited<ReturnType<typeof createContext>>
  files: Map<string, Uint8Array>
}

async function make(
  pwa: PwaOptions,
  extra: Record<string, string | Uint8Array> = {},
  app: Record<string, unknown> = {},
): Promise<Made> {
  const text: Record<string, string> = { "app/pages/index.ts": `export default () => "home";` }
  const fake = await createApp(text)
  apps.push(fake)
  for (const [file, content] of Object.entries(extra)) {
    if (typeof content === "string") await fake.write(file, content)
    else await Bun.write(`${fake.root}/${file}`, content)
  }
  const hamur = await createContext({
    rootDir: fake.root,
    overrides: { preset: "static", use: [module(pwa)], app } as never,
  })
  const files = new Map<string, Uint8Array>()
  for (const [path, source] of await publicSources(hamur)) if (source.bytes) files.set(path, source.bytes)
  return { hamur, files }
}

const themeColors = (hamur: Made["hamur"]) =>
  (hamur.options.app.head.meta ?? []).filter((meta) => meta.name === "theme-color").map((meta) => meta.content)

const sizeOf = async (bytes: Uint8Array) => {
  const { width, height } = await new Bun.Image(bytes).metadata()
  return `${width}x${height}`
}

test("each size is emitted under buildAssetsDir with a content hash and listed in the manifest", async () => {
  const { hamur, files } = await make({ icons: { source: "app/icon.png" } }, { "app/icon.png": png(512, 512) })
  const names = [...files.keys()].sort()
  expect(names).toEqual([
    expect.stringMatching(/^\/_hamur\/pwa-apple-180-[0-9a-f]{8}\.png$/),
    expect.stringMatching(/^\/_hamur\/pwa-icon-192-[0-9a-f]{8}\.png$/),
    expect.stringMatching(/^\/_hamur\/pwa-icon-512-[0-9a-f]{8}\.png$/),
  ])
  expect(await sizeOf(files.get(names[1]!)!)).toBe("192x192")
  expect(await sizeOf(files.get(names[2]!)!)).toBe("512x512")
  const manifest = hamur.options.app.manifest as unknown as { display: string; icons: Array<Record<string, string>> }
  expect(manifest.display).toBe("standalone")
  expect(manifest.icons).toEqual([
    { src: names[1]!, sizes: "192x192", type: "image/png", purpose: "any" },
    { src: names[2]!, sizes: "512x512", type: "image/png", purpose: "any" },
  ])
  expect(hamur.options.app.head.link).toEqual([{ rel: "apple-touch-icon", sizes: "180x180", href: names[0]! }])
})

test("replacing icon bytes with the same modification time changes the manifest URL", async () => {
  const fake = await createApp({ "app/pages/index.ts": 'export default () => "home"' })
  apps.push(fake)
  const source = "app/icon.png"
  const file = `${fake.root}/${source}`
  const time = new Date("2025-01-01")
  const icon = async (size: number) => {
    await Bun.write(file, png(size, size))
    await utimes(file, time, time)
    const hamur = await createContext({
      rootDir: fake.root,
      overrides: { preset: "static", use: [module({ icons: { source, sizes: [64], apple: false } })] } as never,
    })
    return (hamur.options.app.manifest as { icons: Array<{ src: string }> }).icons[0]!.src
  }
  const first = await icon(64)
  expect(await icon(128)).not.toBe(first)
})

test("a maskable source gives pwa-maskable-<n> files with purpose maskable", async () => {
  const { hamur, files } = await make(
    { icons: { source: "app/icon.png", maskable: "app/mask.png", sizes: [64], apple: false } },
    { "app/icon.png": png(128, 128), "app/mask.png": png(64, 64) },
  )
  const names = [...files.keys()].sort()
  expect(names).toEqual([
    expect.stringMatching(/^\/_hamur\/pwa-icon-64-[0-9a-f]{8}\.png$/),
    expect.stringMatching(/^\/_hamur\/pwa-maskable-64-[0-9a-f]{8}\.png$/),
  ])
  const icons = (hamur.options.app.manifest as { icons: Array<{ purpose: string; src: string }> }).icons
  expect(icons.map((icon) => icon.purpose)).toEqual(["any", "maskable"])
  expect(hamur.options.app.head.link ?? []).toEqual([])
})

test("apple: false and an app/apple-icon file both leave out the generated apple-touch-icon", async () => {
  const off = await make({ icons: { source: "app/icon.png", apple: false } }, { "app/icon.png": png(512, 512) })
  expect([...off.files.keys()].some((name) => name.includes("pwa-apple"))).toBe(false)
  expect(off.hamur.options.app.head.link ?? []).toEqual([])

  const own = await make(
    { icons: { source: "app/icon.png" } },
    { "app/icon.png": png(512, 512), "app/apple-icon.png": png(180, 180) },
  )
  expect([...own.files.keys()].some((name) => name.includes("pwa-apple"))).toBe(false)
  expect(
    (own.hamur.options.app.head.link ?? []).some(
      (link) => link.rel === "apple-touch-icon" && String(link.href).includes("pwa-apple"),
    ),
  ).toBe(false)
})

test("the manifest keeps what the app set, and theme_color becomes a theme-color meta", async () => {
  const { hamur } = await make(
    {},
    {},
    { manifest: { name: "Demo", display: "minimal-ui", theme_color: "#102030", icons: [{ src: "/own.png" }] } },
  )
  expect(hamur.options.app.manifest).toEqual({
    name: "Demo",
    display: "minimal-ui",
    theme_color: "#102030",
    icons: [{ src: "/own.png" }],
  })
  expect(themeColors(hamur)).toEqual(["#102030"])
})

test("an existing theme-color meta is kept", async () => {
  const { hamur } = await make(
    {},
    {},
    { head: { meta: [{ name: "theme-color", content: "#fff" }] }, manifest: { theme_color: "#000" } },
  )
  expect(themeColors(hamur)).toEqual(["#fff"])
})

test("app.manifest: false is left alone", async () => {
  const { hamur } = await make(
    { icons: { source: "app/icon.png" } },
    { "app/icon.png": png(512, 512) },
    { manifest: false },
  )
  expect(hamur.options.app.manifest).toBe(false)
})

test("a source that does not exist fails with its path", async () => {
  await expect(make({ icons: { source: "app/missing.png" } })).rejects.toThrow(
    "pwa.icons.source: app/missing.png does not exist",
  )
})

test("a source that is not a PNG, JPEG or WebP file fails", async () => {
  await expect(
    make({ icons: { source: "app/icon.svg" } }, { "app/icon.svg": `<svg xmlns="http://www.w3.org/2000/svg"/>` }),
  ).rejects.toThrow("pwa.icons.source: app/icon.svg is not a PNG, JPEG or WebP file")
})

test("a source that is not square fails with its size", async () => {
  await expect(make({ icons: { source: "app/icon.png" } }, { "app/icon.png": png(512, 400) })).rejects.toThrow(
    "pwa.icons.source: app/icon.png is 512x400; an app icon is square",
  )
})

test("a source smaller than the largest size fails with its size", async () => {
  await expect(make({ icons: { source: "app/icon.png" } }, { "app/icon.png": png(256, 256) })).rejects.toThrow(
    "pwa.icons.source: app/icon.png is 256x256; the largest size, 512, needs a source at least that large",
  )
})

test("the apple size counts toward the largest size", async () => {
  await expect(
    make({ icons: { source: "app/icon.png", sizes: [64] } }, { "app/icon.png": png(128, 128) }),
  ).rejects.toThrow(
    "pwa.icons.source: app/icon.png is 128x128; the largest size, 180, needs a source at least that large",
  )
})

test("the same checks name pwa.icons.maskable", async () => {
  await expect(
    make(
      { icons: { source: "app/icon.png", maskable: "app/mask.png", sizes: [64], apple: false } },
      { "app/icon.png": png(64, 64), "app/mask.png": png(32, 32) },
    ),
  ).rejects.toThrow(
    "pwa.icons.maskable: app/mask.png is 32x32; the largest size, 64, needs a source at least that large",
  )
  await expect(
    make(
      { icons: { source: "app/icon.png", maskable: "app/nope.png", sizes: [64], apple: false } },
      { "app/icon.png": png(64, 64) },
    ),
  ).rejects.toThrow("pwa.icons.maskable: app/nope.png does not exist")
})

test("a bad option fails at load", async () => {
  await expect(make({ registerType: "auto" } as never)).rejects.toThrow(
    'pwa.registerType must be "prompt" or "autoUpdate" (got "auto")',
  )
})
