import { describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { appendFile, readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { publicUrlsKept } from "../../../packages/fonts/src/build/public-url.ts"
import { fontTables, sfnt } from "../../../packages/fonts/test/sfnt.ts"
import { addBuildLogSink, type LogRecord } from "../../../packages/hamur/src/log/index.ts"
import { buildFixture, type Fixture, type FixtureOptions } from "../../utils/app.ts"
import { devFixture, outputText } from "../../utils/vite-compat.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"
import fonts from "../../../packages/fonts/src/index.ts"

const flat = (css: string): string => css.replace(/\s+/g, "")

async function build(options: FixtureOptions = {}): Promise<{ app: Fixture; logs: string[] }> {
  const logs: string[] = []
  const remove = addBuildLogSink({
    write: (record: LogRecord) => void logs.push(`[${record.bindings.name}] ${record.msg}`),
  })
  try {
    return { app: await buildFixture("fonts-local", options), logs }
  } finally {
    remove()
  }
}

const builtCss = async (app: Fixture): Promise<string> =>
  flat(await outputText(join(app.root, ".output/public/_hamur")))
const faces = (css: string, family: string): string[] =>
  css.match(new RegExp(`@font-face\\{font-family:"?${family}"?;[^}]*\\}`, "g")) ?? []

describe("fonts-local build", () => {
  test("public/Inter.woff2 builds one @font-face after the inlined @import; the URL is kept when Bun leaves a root-absolute url() alone, else it is the asset URL", async () => {
    const kept = await publicUrlsKept()
    const { app } = await build()
    try {
      const css = await builtCss(app)
      const inter = faces(css, "Inter")
      expect(inter).toHaveLength(1)
      if (kept) {
        expect(inter[0]).toMatch(
          /^@font-face\{font-family:"?Inter"?;src:url\(\/Inter\.woff2\)\s*format\("?woff2"?\);font-display:swap\}$/,
        )
        expect(existsSync(join(app.root, ".output/public/Inter.woff2"))).toBe(true)
      } else {
        expect(inter[0]).toMatch(
          /^@font-face\{font-family:"?Inter"?;src:url\(\/_hamur\/Inter-[0-9a-z]+\.woff2\)\s*format\("?woff2"?\);font-display:swap\}$/,
        )
      }
      expect(css.indexOf("margin:0")).toBeGreaterThan(-1)
      expect(css.indexOf("margin:0")).toBeLessThan(css.indexOf("@font-face"))
    } finally {
      await app.close()
    }
  }, 120_000)

  test("app/assets/fonts/Brand-600.woff2 is hashed by the asset pipeline and written with its weight", async () => {
    const { app } = await build()
    try {
      const [brand] = faces(await builtCss(app), "Brand")
      expect(brand).toMatch(/src:url\(\/_hamur\/Brand-600-[0-9a-z]+\.woff2\)\s*format\("?woff2"?\)/)
      expect(brand).toContain("font-weight:600")
      expect(brand).toContain("font-display:swap")
      const names = await readdir(join(app.root, ".output/public/_hamur"))
      expect(names.some((name) => /^Brand-600-[0-9a-z]+\.woff2$/.test(name))).toBe(true)
    } finally {
      await app.close()
    }
  }, 120_000)

  test("a family no provider resolves logs one line, however often CSS names it", async () => {
    const { app, logs } = await build({
      prepare: (root) =>
        appendFile(join(root, "app/pages/index.css"), "a { font-family: Nope; }\nb { font-family: Nope; }\n"),
    })
    try {
      expect(
        logs.filter(
          (line) =>
            line === "[fonts] " + diagnostic({ code: "HAMUR_W5724", message: 'No provider found for font "Nope"' }, {}),
        ),
      ).toHaveLength(1)
      expect(faces(await builtCss(app), "Nope")).toEqual([])
    } finally {
      await app.close()
    }
  }, 120_000)

  test("fonts.enabled: false writes no face and asks no provider", async () => {
    const { app, logs } = await build({
      config: { use: [fonts({ enabled: false })] },
      prepare: (root) => appendFile(join(root, "app/pages/index.css"), "a { font-family: Nope; }\n"),
    })
    try {
      expect(await builtCss(app)).not.toContain("@font-face")
      expect(logs.filter((line) => line.startsWith("[fonts]"))).toEqual([])
    } finally {
      await app.close()
    }
  }, 120_000)

  test("a font with readable tables gets a fallback face per generic family, named after it in each list; a fake file logs the cmap line once", async () => {
    const real = sfnt(
      fontTables({
        unitsPerEm: 1000,
        ascender: 900,
        descender: -250,
        lineGap: 50,
        advances: [500, 200, 600],
        numGlyphs: 28,
        cmap: "format4",
      }),
    )
    const { app, logs } = await build({
      prepare: async (root) => {
        await writeFile(join(root, "app/assets/fonts/Real.ttf"), real)
        await appendFile(
          join(root, "app/pages/index.css"),
          "p { font-family: Real, serif; }\nsmall { font: 12px Real; }\n",
        )
      },
    })
    try {
      // Bun's minifier writes the family as an escaped identifier (Real\ Fallback\:\ Arial), so quotes and escapes are dropped before matching.
      const css = (await builtCss(app)).replace(/["\\]/g, "")
      expect(css).toMatch(
        /@font-face\{font-family:RealFallback:TimesNewRoman;src:local\(TimesNewRoman\);size-adjust:[\d.]+%;ascent-override:[\d.]+%;descent-override:[\d.]+%;line-gap-override:[\d.]+%\}/,
      )
      expect(css).toMatch(/@font-face\{font-family:RealFallback:Arial;src:local\(Arial\)/)
      expect(css).toContain("font-family:Real,RealFallback:TimesNewRoman,serif")
      expect(css).toContain("font:12pxReal,RealFallback:Arial")
      expect(css).not.toContain("InterFallback")
      expect(logs.filter((line) => line.startsWith("[fonts] HAMUR_W5730 No fallback metrics"))).toEqual([
        "[fonts] " +
          diagnostic(
            { code: "HAMUR_W5730", message: "No fallback metrics for font Inter: its file has no readable cmap" },
            {},
          ),
        "[fonts] " +
          diagnostic(
            { code: "HAMUR_W5730", message: "No fallback metrics for font Brand: its file has no readable cmap" },
            {},
          ),
      ])
    } finally {
      await app.close()
    }
  }, 120_000)

  test("fonts.fallbacks: false writes no fallback face and reads no file", async () => {
    const { app, logs } = await build({ config: { use: [fonts({ fallbacks: false })] } })
    try {
      expect(await builtCss(app)).not.toContain("Fallback")
      expect(logs.filter((line) => line.startsWith("[fonts] HAMUR_W5730 No fallback metrics"))).toEqual([])
    } finally {
      await app.close()
    }
  }, 120_000)

  test("a wrong fonts value is a build error naming the key", async () => {
    await expect(build({ config: { use: [fonts({ cache: 1 as never })] } })).rejects.toThrow(
      "fonts.cache must be a boolean (got 1)",
    )
  }, 120_000)
})

describe("fonts-local dev", () => {
  test("hamur dev serves the same rule", async () => {
    const kept = await publicUrlsKept()
    const dev = await devFixture("fonts-local", "Local:")
    try {
      const stylesheets = async () => {
        const shell = await (await fetch(`${dev.base}/_hamur/shell`)).text()
        const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
        return flat(
          (
            await Promise.all(
              sheets.map(async (href) => (await fetch(new URL(href, `${dev.base}/_hamur/shell`))).text()),
            )
          ).join("\n"),
        )
      }
      const css = await dev.until(stylesheets, (text) => text.includes("@font-face"), "the face in the page's CSS")
      const inter = faces(css, "Inter")
      expect(inter).toHaveLength(1)
      expect(inter[0]).toMatch(/src:url\([^)]+\)\s*format\("?woff2"?\);font-display:swap;?\}$/)
      if (kept) expect(inter[0]).toContain("src:url(/Inter.woff2)")
      expect(faces(css, "Brand")).toHaveLength(1)
      expect(faces(css, "Brand")[0]).toContain("font-weight:600")
    } finally {
      await dev.stop()
    }
  }, 120_000)
})
