import { describe, expect, test } from "bun:test"
import { fallbackFaceRule } from "../inject.ts"
import { fontTables, sfnt, woff, woff2, type TestFont } from "../../test/sfnt.ts"
import {
  fallbackOverrides,
  familyMetrics,
  metricSources,
  rankFaces,
  readFontMetrics,
  SYSTEM_METRICS,
} from "./fallbacks.ts"

const FONT: TestFont = {
  unitsPerEm: 1000,
  ascender: 900,
  descender: -250,
  lineGap: 50,
  advances: [500, 200, 600],
  numGlyphs: 28,
  cmap: "format4",
}

// By hand: the space is 200 wide, a–z take the last advance, 600; the space weighs 0.154 of 0.9117, the letters 0.7577.
const MEAN = (0.154 * 200 + 0.7577 * 600) / 0.9117
const SIZE_ADJUST = MEAN / 1000 / (899.0846 / 2048)
const EXPECTED = {
  sizeAdjust: SIZE_ADJUST,
  ascent: 900 / (1000 * SIZE_ADJUST),
  descent: 250 / (1000 * SIZE_ADJUST),
  lineGap: 50 / (1000 * SIZE_ADJUST),
}

const near = (actual: number, expected: number) => expect(Math.abs(actual / expected - 1)).toBeLessThan(1e-4)

describe("the table reader", () => {
  const tables = fontTables(FONT)
  const files: Array<[string, Uint8Array]> = [
    ["TTF", sfnt(tables)],
    ["OTF", sfnt(tables, 0x4f54544f)],
    ["TTF with a format 12 cmap", sfnt(fontTables({ ...FONT, cmap: "format12" }))],
    ["WOFF", woff(tables)],
    ["WOFF2", woff2(tables, false)],
    ["WOFF2 with a transformed hmtx", woff2(tables, true)],
  ]

  for (const [name, bytes] of files) {
    test(`${name}: the four overrides against Arial equal the values computed by hand within 0.01 %`, () => {
      const metrics = readFontMetrics(bytes)!
      expect(metrics).toMatchObject({ unitsPerEm: 1000, ascender: 900, descender: -250, lineGap: 50 })
      near(metrics.meanWidth, MEAN)
      const overrides = fallbackOverrides(metrics, SYSTEM_METRICS.Arial!)
      for (const key of ["sizeAdjust", "ascent", "descent", "lineGap"] as const) near(overrides[key], EXPECTED[key])
    })
  }

  test("the face is written with the four descriptors in percent", () => {
    const rule = fallbackFaceRule(
      "Inter",
      "Arial",
      fallbackOverrides(readFontMetrics(sfnt(tables))!, SYSTEM_METRICS.Arial!),
    )
    expect(rule).toMatch(
      /^@font-face \{ font-family: "Inter Fallback: Arial"; src: local\("Arial"\); size-adjust: [\d.]+%; ascent-override: [\d.]+%; descent-override: [\d.]+%; line-gap-override: [\d.]+% \}$/,
    )
    const written = Object.fromEntries(
      [...rule.matchAll(/([a-z-]+): ([\d.]+)%/g)].map((match) => [match[1]!, Number(match[2]) / 100]),
    )
    near(written["size-adjust"]!, EXPECTED.sizeAdjust)
    near(written["ascent-override"]!, EXPECTED.ascent)
    near(written["descent-override"]!, EXPECTED.descent)
    near(written["line-gap-override"]!, EXPECTED.lineGap)
  })

  test("a font with no cmap, and a file that is not a font, cannot be read", () => {
    expect(() => readFontMetrics(sfnt(fontTables({ ...FONT, cmap: "none" })))).toThrow("no cmap")
    expect(() =>
      readFontMetrics(new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])),
    ).toThrow()
  })

  test("a cmap that maps none of a–z gives no metrics and throws nothing, the space alone included", () => {
    expect(readFontMetrics(sfnt(fontTables({ ...FONT, cmap: "empty" })))).toBeUndefined()
    expect(readFontMetrics(sfnt(fontTables({ ...FONT, cmap: "space" })))).toBeUndefined()
  })

  test("the system table: unitsPerEm 2048, Courier New's advance everywhere, Helvetica's widths are Arial's", () => {
    expect(Object.keys(SYSTEM_METRICS)).toEqual([
      "Arial",
      "Helvetica",
      "Times New Roman",
      "Georgia",
      "Courier New",
      "Segoe UI",
      "Roboto",
    ])
    for (const metrics of Object.values(SYSTEM_METRICS)) expect(metrics.unitsPerEm).toBe(2048)
    expect(SYSTEM_METRICS["Courier New"]!.meanWidth).toBe(1229)
    expect(SYSTEM_METRICS.Helvetica).toEqual(SYSTEM_METRICS.Arial!)
  })
})

describe("the file a family's metrics come from", () => {
  test("the upright face nearest 400, of the latin subset, first", () => {
    const sources = metricSources([
      { src: [{ url: "/italic.woff2" }], weight: "400", style: "italic", subset: "latin" },
      { src: [{ url: "/bold.woff2" }], weight: "700", style: "normal", subset: "latin" },
      { src: [{ name: "Inter" }, { url: "/ext.woff2" }], weight: "400", style: "normal", subset: "latin-ext" },
      { src: [{ url: "/latin.woff2" }], weight: "100 900", style: "normal", subset: "latin" },
    ])
    expect(sources).toEqual(["/latin.woff2", "/ext.woff2", "/bold.woff2", "/italic.woff2"])
  })

  test("rankFaces orders whole faces: upright before slanted, then nearest 400 with a range holding it at 0, then source order", () => {
    const face = (name: string, weight: string | undefined, style?: string) => ({
      src: [{ url: `/${name}.woff2` }],
      ...(weight ? { weight } : {}),
      ...(style ? { style } : {}),
    })
    const ranked = rankFaces([
      face("italic", "400", "italic"),
      face("light", "300"),
      face("bold", "700"),
      face("range", "100 900"),
      face("none", undefined),
      face("regular", "400"),
    ])
    expect(ranked.map((entry) => entry.src[0]!.url)).toEqual([
      "/range.woff2",
      "/none.woff2",
      "/regular.woff2",
      "/light.woff2",
      "/bold.woff2",
      "/italic.woff2",
    ])
  })

  test("a file with no readable cmap is reported once; a file the build cannot read is skipped", async () => {
    const reported: string[] = []
    const files: Record<string, Uint8Array> = {
      "/broken.woff2": new Uint8Array(16),
      "/good.ttf": sfnt(fontTables(FONT)),
    }
    const scope = {
      read: async (url: string) => files[url],
      report: (problem: { error: { text: string } }) => void reported.push(problem.error.text),
    }
    expect(
      await familyMetrics(
        "Foo",
        [{ src: [{ url: "https://fonts.gstatic.com/x.woff2" }, { url: "/broken.woff2" }] }],
        scope,
      ),
    ).toBeUndefined()
    expect(reported).toEqual(["No fallback metrics for font Foo: its file has no readable cmap"])
    expect(
      (
        await familyMetrics(
          "Bar",
          [{ src: [{ url: "https://fonts.gstatic.com/x.woff2" }, { url: "/good.ttf" }] }],
          scope,
        )
      )?.unitsPerEm,
    ).toBe(1000)
    expect(reported).toHaveLength(1)
  })
})
