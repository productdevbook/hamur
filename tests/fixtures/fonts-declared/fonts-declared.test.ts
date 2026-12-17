import { describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdir, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fallbackOverrides, readFontMetrics, SYSTEM_METRICS } from "../../../packages/fonts/src/build/fallbacks.ts"
import fonts from "../../../packages/fonts/src/index.ts"
import type { FontsOptions } from "../../../packages/fonts/src/types.ts"
import { fontTables, woff2, type TestFont } from "../../../packages/fonts/test/sfnt.ts"
import { buildFixture, type Fixture, type FixtureOptions } from "../../utils/app.ts"
import { devFixture, outputText } from "../../utils/vite-compat.ts"

const BRAND: TestFont = {
  unitsPerEm: 1000,
  ascender: 900,
  descender: -250,
  lineGap: 50,
  advances: [500, 200, 600],
  numGlyphs: 28,
  cmap: "format4",
}
const SHOP: TestFont = { ...BRAND, ascender: 800, descender: -200, lineGap: 30, advances: [500, 200, 700] }

async function writeFonts(root: string): Promise<void> {
  await mkdir(join(root, "public/fonts"), { recursive: true })
  await writeFile(join(root, "app/pages/brand.woff2"), woff2(fontTables(BRAND), false))
  await writeFile(join(root, "public/fonts/shop.woff2"), woff2(fontTables(SHOP), false))
}

const asking = (extra: FontsOptions = {}) =>
  fonts({ priority: ["asked"], providers: { asked: "./providers/asked.ts" }, ...extra })

const build = (options: FixtureOptions = {}): Promise<Fixture> =>
  buildFixture("fonts-declared", { prepare: writeFonts, ...options })

// The route of the fixture imports @hamur/fonts/server, whose data module exists only while the module is on.
const withoutModule = (): Promise<Fixture> =>
  build({
    config: { use: [fonts({ enabled: false })] },
    async prepare(root) {
      await writeFonts(root)
      await rm(join(root, "server"), { recursive: true })
    },
  })

const flat = (css: string): string => css.replace(/\s+/g, "")
// Bun's minifier writes "Brand Fallback: Arial" as an escaped identifier, so quotes and escapes are dropped before matching.
const plain = (css: string): string => flat(css).replace(/["\\]/g, "")
const builtCss = async (app: Fixture): Promise<string> =>
  flat(await outputText(join(app.root, ".output/public/_hamur")))
const faces = (css: string, family: string): string[] =>
  css.match(new RegExp(`@font-face\\{font-family:"?${family}"?;[^}]*\\}`, "g")) ?? []

const FALLBACK_FACE = (family: string, system: string) =>
  new RegExp(
    `@font-face\\{font-family:${family}Fallback:${system};src:local\\(${system}\\);size-adjust:([\\d.]+)%;ascent-override:([\\d.]+)%;descent-override:([\\d.]+)%;line-gap-override:([\\d.]+)%;?\\}`,
  )

function expectNumbers(css: string, family: string, system: string, font: TestFont): void {
  const found = FALLBACK_FACE(family, system.replace(/ /g, "")).exec(css)
  expect(found, `the ${system} face of ${family}`).not.toBeNull()
  const expected = fallbackOverrides(readFontMetrics(woff2(fontTables(font), false))!, SYSTEM_METRICS[system]!)
  const [sizeAdjust, ascent, descent, lineGap] = found!.slice(1).map((value) => Number(value) / 100)
  expect(sizeAdjust).toBeCloseTo(expected.sizeAdjust, 3)
  expect(ascent).toBeCloseTo(expected.ascent, 3)
  expect(descent).toBeCloseTo(expected.descent, 3)
  expect(lineGap).toBeCloseTo(expected.lineGap, 3)
}

describe("fonts-declared build", () => {
  test("the app's rules are what they are without the module, and each family has a face per system font of its lists", async () => {
    const app = await build()
    const bare = await withoutModule()
    try {
      const css = await builtCss(app)
      const without = await builtCss(bare)
      for (const family of ["Brand", "Shop"]) {
        expect(faces(css, family)).toHaveLength(1)
        expect(faces(css, family)).toEqual(faces(without, family))
      }
      expect(faces(css, "Brand")[0]).toMatch(
        /^@font-face\{font-family:"?Brand"?;src:url\(\/shop\/_hamur\/brand-[0-9a-z]+\.woff2\)\s*format\("?woff2"?\);font-display:swap\}$/,
      )
      expect(faces(css, "Shop")[0]).toContain("src:url(/shop/fonts/shop.woff2)")
      expect(faces(css, "Shop")[0]).toContain("font-weight:700")

      const text = plain(await outputText(join(app.root, ".output/public/_hamur")))
      expect(text.match(/@font-face\{font-family:BrandFallback:/g)).toHaveLength(2)
      expect(text.match(/@font-face\{font-family:ShopFallback:/g)).toHaveLength(1)
      expectNumbers(text, "Brand", "Arial", BRAND)
      expectNumbers(text, "Brand", "Courier New", BRAND)
      expectNumbers(text, "Shop", "Times New Roman", SHOP)
      expect(text).toContain("font-family:Brand,BrandFallback:Arial,sans-serif")
      expect(text).toContain("font:16pxShop,ShopFallback:TimesNewRoman,serif")
      expect(text).toContain("--font-mono:Brand,BrandFallback:CourierNew,monospace")
    } finally {
      await app.close()
      await bare.close()
    }
  }, 240_000)

  test("no provider is asked and no preload line names a declared file", async () => {
    const app = await build()
    try {
      expect(existsSync(join(app.root, "asked.txt"))).toBe(false)
      expect(await app.html("/shop/")).not.toContain('as="font"')
      expect(await outputText(join(app.root, ".output/public/_hamur"))).not.toContain('as="font"')
    } finally {
      await app.close()
    }
  }, 120_000)

  const variants: Array<[string, FontsOptions]> = [
    ["without an entry in fonts.families", {}],
    [
      'with families: [{ name, provider: "none" }]',
      {
        families: [
          { name: "Brand", provider: "none" },
          { name: "Shop", provider: "none" },
        ],
      },
    ],
  ]
  for (const [label, extra] of variants) {
    test(`getFontData lists no declared family and the faces stay, ${label}`, async () => {
      const app = await build({ config: { app: { baseURL: "/" }, use: [asking(extra)] } })
      try {
        const body = (await app.json("/api/font-data")) as { families: string[]; message: string }
        expect(body.families).toEqual([])
        expect(body.message).toContain('"Brand" is not a resolved family')
        expect(existsSync(join(app.root, "asked.txt"))).toBe(false)
        const text = plain(await outputText(join(app.root, ".output/public/_hamur")))
        expectNumbers(text, "Brand", "Arial", BRAND)
        expectNumbers(text, "Shop", "Times New Roman", SHOP)
      } finally {
        await app.close()
      }
    }, 120_000)
  }
})

describe("fonts-declared dev", () => {
  test("hamur dev serves the app's rule once and the fallback faces with the lists naming them", async () => {
    const dev = await devFixture("fonts-declared", "Local:", writeFonts)
    try {
      const stylesheets = async () => {
        const shell = await (await fetch(`${dev.base}/_hamur/shell`)).text()
        const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
        return plain(
          (
            await Promise.all(
              sheets.map(async (href) => (await fetch(new URL(href, `${dev.base}/_hamur/shell`))).text()),
            )
          ).join("\n"),
        )
      }
      const css = await dev.until(stylesheets, (text) => text.includes("BrandFallback"), "the fallback faces")
      expect(css.match(/font-family:Brand;/g)).toHaveLength(1)
      expect(css.match(/font-family:Shop;/g)).toHaveLength(1)
      expectNumbers(css, "Brand", "Arial", BRAND)
      expectNumbers(css, "Shop", "Times New Roman", SHOP)
      expect(css).toContain("font-family:Brand,BrandFallback:Arial,sans-serif")
      expect(existsSync(join(dev.root, "asked.txt"))).toBe(false)
    } finally {
      await dev.stop()
    }
  }, 120_000)
})
