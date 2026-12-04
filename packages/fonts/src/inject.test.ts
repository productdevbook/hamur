import { describe, expect, test } from "bun:test"
import { fontFaceRule, insertRules } from "./inject.ts"
import { scanCss } from "./scan.ts"

describe("fontFaceRule", () => {
  test("a public file with no weight is one rule with the family's display", () => {
    expect(
      fontFaceRule("Inter", { src: [{ url: "/Inter.woff2", format: "woff2" }], style: "normal" }, { display: "swap" }),
    ).toBe('@font-face { font-family: "Inter"; src: url(/Inter.woff2) format("woff2"); font-display: swap }')
  })

  test("every descriptor, a path that needs quotes, truetype and local()", () => {
    const rule = fontFaceRule(
      "Open Sans",
      {
        src: [{ url: "/a b/x.woff2", format: "woff2" }, { url: "/x.ttf", format: "ttf" }, { name: "Open Sans" }],
        weight: "700",
        style: "italic",
        unicodeRange: "U+0000-00FF",
      },
      { display: "optional", stretch: "75%", featureSettings: '"liga" 0', variationSettings: '"wght" 500' },
    )
    expect(rule).toBe(
      '@font-face { font-family: "Open Sans"; src: url("/a b/x.woff2") format("woff2"), url(/x.ttf) format("truetype"), local("Open Sans"); font-weight: 700; font-style: italic; font-stretch: 75%; unicode-range: U+0000-00FF; font-display: optional; font-feature-settings: "liga" 0; font-variation-settings: "wght" 500 }',
    )
  })

  test("a descriptor the family sets wins over the provider's, the family's display wins over the provider's", () => {
    const rule = fontFaceRule(
      "A",
      { src: [{ url: "/a.woff2" }], unicodeRange: "U+1", display: "swap" },
      { display: "block", unicodeRange: "U+2" },
    )
    expect(rule).toBe('@font-face { font-family: "A"; src: url(/a.woff2); unicode-range: U+2; font-display: block }')
  })

  test("a quote or backslash in the family name is escaped", () => {
    expect(fontFaceRule('A"B\\C', { src: [{ url: "/a.woff2" }] }, { display: "swap" })).toContain(
      'font-family: "A\\"B\\\\C"',
    )
  })
})

describe("insertRules", () => {
  test("goes after the leading statements, on its own lines", () => {
    const css = '@import "a.css";\n:root { font-family: Inter }'
    const { insertAt } = scanCss(css)
    expect(insertRules(css, insertAt, ["@font-face { a }", "@font-face { b }"])).toBe(
      '@import "a.css";\n@font-face { a }\n@font-face { b }\n:root { font-family: Inter }',
    )
  })

  test("with no leading statement it goes first", () => {
    expect(insertRules(":root{}", 0, ["R1", "R2"])).toBe("R1\nR2\n:root{}")
  })

  test("a file with no rules is returned as it is", () => {
    expect(insertRules(":root{}", 0, [])).toBe(":root{}")
  })

  test("a leading @import stays before the rule, so the browser still honours it", () => {
    const css = '@import url("x.css");\n:root { font-family: Inter }'
    const out = insertRules(css, scanCss(css).insertAt, ["@font-face { a }"])
    expect(out.indexOf("@import")).toBeLessThan(out.indexOf("@font-face"))
  })
})
