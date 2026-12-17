import { describe, expect, test } from "bun:test"
import { resolveOptions } from "./options.ts"
import { createResolver } from "./resolve.ts"
import { isSystemFamily, scanCss } from "./scan.ts"

const names = (css: string, options?: Parameters<typeof scanCss>[1]): string[][] =>
  scanCss(css, options).uses.map((use) => use.names.map((family) => family.name))

describe("the tokenizer", () => {
  test("reads a font-family declaration, quoted or not, and leaves generic families out", () => {
    expect(names(":root { font-family: Inter }")).toEqual([["Inter"]])
    expect(names('a { font-family: "Open Sans", Inter Tight, sans-serif; }')).toEqual([["Open Sans", "Inter Tight"]])
    expect(names("a { FONT-FAMILY: Foo !important }")).toEqual([["Foo"]])
  })

  test("a backslash and the character after it are one unit outside a string", () => {
    const css = String.raw`@import "a.css";
.content-\[\'\'\]::before { content: '' }
:root { font-family: Inter, sans-serif }`
    const scan = scanCss(css)
    expect(scan.uses.map((use) => use.names.map((name) => name.name))).toEqual([["Inter"]])
    expect(css.slice(0, scan.insertAt)).toBe('@import "a.css";')
    expect(names("a { background: url(a\\).png); font-family: Inter }")).toEqual([["Inter"]])
  })

  test("a family inside a comment is not read", () => {
    expect(names("/* font-family: Nope; */ a { color: red; /* font-family: Nope */ }")).toEqual([])
  })

  test("a string and a url() hide their delimiters", () => {
    expect(names('a { content: "font-family: Nope;" ; font-family: Inter }')).toEqual([["Inter"]])
    expect(names("a { background: url(a;b.png); font-family: Inter }")).toEqual([["Inter"]])
    expect(names('a { background: url("a;}b.png"); font-family: Inter }')).toEqual([["Inter"]])
    expect(names('a[data-x="{;}"] { font-family: Attr }')).toEqual([["Attr"]])
  })

  test("the font shorthand: the list after the size and an optional line-height", () => {
    expect(names("a { font: italic bold 16px/1.5 Inter, serif }")).toEqual([["Inter"]])
    expect(names("a { font: 16px / 1.5 'Fira Code', monospace }")).toEqual([["Fira Code"]])
    expect(names("a { font: oblique 10deg 12px Foo }")).toEqual([["Foo"]])
    expect(names("a { font: 1rem Inter }")).toEqual([["Inter"]])
  })

  test("a font with no size token is not read", () => {
    expect(names("a { font: caption }")).toEqual([])
    expect(names("a { font: bold Inter }")).toEqual([])
  })

  test("a rule at any depth of nesting, @media and @layer", () => {
    expect(names("@media (min-width: 600px) { a { b { font-family: Deep } } }")).toEqual([["Deep"]])
    expect(names("a { &:hover { font-family: Nested } font-family: Outer }")).toEqual([["Nested"], ["Outer"]])
    expect(names("@layer base { a { font-family: L } }")).toEqual([["L"]])
  })

  test("a declaration inside @font-face is a descriptor: the family is declared, not used", () => {
    const scan = scanCss("@font-face { font-family: Brand; src: url(b.woff2) } a { font-family: Brand, Inter }")
    expect(scan.declared).toEqual([{ family: "Brand", urls: ["b.woff2"], latin: true, adjusted: false }])
    expect(scan.uses.map((use) => use.names.map((family) => family.name))).toEqual([["Brand", "Inter"]])
  })

  test("var(), env() and a size are not family names", () => {
    expect(names("a { font-family: var(--x), Inter, env(y) }")).toEqual([["Inter"]])
    expect(names("a { font-family: inherit }")).toEqual([])
  })

  test("a custom property is read by processCSSVariables", () => {
    const css = ":root { --font-sans: Inter, system-ui; --other: Nope; --font-size: 16px }"
    expect(names(css)).toEqual([["Inter"]])
    expect(names(css, { customProperties: false })).toEqual([])
    expect(names(":root { --font-sans: Inter; --other: Nope }", { customProperties: true })).toEqual([
      ["Inter"],
      ["Nope"],
    ])
  })

  test("a name Bun's minifier wrote with escapes is read without them", () => {
    expect(names("a { font-family: Open\\ Sans, Inter }")).toEqual([["Open Sans", "Inter"]])
    expect(names(":root{--font-sans:Open\\ Sans,sans-serif}")).toEqual([["Open Sans"]])
  })

  test("each name carries its range in the text", () => {
    const css = 'a { font-family: "Open Sans", Inter }'
    const [use] = scanCss(css).uses
    expect(use!.names.map((family) => css.slice(family.start, family.end))).toEqual(['"Open Sans"', "Inter"])
  })

  test("a list carries the generic family it ends with", () => {
    const generics = (css: string) => scanCss(css).uses.map((use) => use.generic)
    expect(
      generics("a { font-family: Inter, sans-serif } b { font: 12px/1 Mono, Monospace } c { font-family: Brand }"),
    ).toEqual(["sans-serif", "monospace", undefined])
    expect(generics('a { font-family: Inter, serif, Other } b { font-family: Inter, "serif" }')).toEqual([
      undefined,
      undefined,
    ])
  })

  test("an unterminated string is an error naming its line", () => {
    expect(() => scanCss("a {\n  font-family: 'Unterminated }")).toThrow("unterminated string on line 2")
    expect(() => scanCss("a {\n  font-family: 'Unterminated }")).toThrow(
      expect.objectContaining({ code: "HAMUR_E5705" }),
    )
  })
})

describe("DeclaredFace", () => {
  const declared = (css: string) => scanCss(css).declared

  test("a rule is read as written: the family unquoted, the urls of its src in order, weight, style, range and the metric descriptors", () => {
    expect(
      declared(`@font-face {
  font-family: "Brand Sans";
  src: url(./a.eot?#iefix) format("embedded-opentype"), url("fonts/b c.woff2") format("woff2"), local("Brand");
  font-weight: bold;
  font-style: Italic;
  unicode-range: U+0000-00FF, U+0131;
  size-adjust: 100%;
}`),
    ).toEqual([
      {
        family: "Brand Sans",
        urls: ["./a.eot?#iefix", "fonts/b c.woff2"],
        weight: "700",
        style: "italic",
        latin: true,
        adjusted: true,
      },
    ])
  })

  test("of two src descriptors the last counts; a rule with local() sources has no urls", () => {
    expect(declared("@font-face { font-family: B; src: url(a.woff2); src: url(b.woff2), local(B) }")[0]!.urls).toEqual([
      "b.woff2",
    ])
    expect(declared('@font-face { font-family: Pictures; src: local("Apple Color Emoji") }')).toEqual([
      { family: "Pictures", urls: [], latin: true, adjusted: false },
    ])
  })

  test("normal is 400, bold is 700, a range stays as written, none is left out", () => {
    const weights = declared(
      "@font-face { font-family: A; font-weight: normal } @font-face { font-family: B; font-weight: BOLD } @font-face { font-family: C; font-weight: 100  900 } @font-face { font-family: D }",
    ).map((face) => face.weight)
    expect(weights).toEqual(["400", "700", "100 900", undefined])
  })

  test("each of the four metric descriptors marks the rule adjusted; font-display does not", () => {
    for (const descriptor of [
      "size-adjust: 90%",
      "ascent-override: 90%",
      "descent-override: 20%",
      "line-gap-override: 0%",
    ])
      expect(declared(`@font-face { font-family: A; src: url(a.woff2); ${descriptor} }`)[0]!.adjusted).toBe(true)
    expect(declared("@font-face { font-family: A; src: url(a.woff2); font-display: swap }")[0]!.adjusted).toBe(false)
  })

  test("latin holds U+0061: no range, a range around it, a wildcard; cyrillic-ext and an unparsable range do not count against it", () => {
    const latin = (range: string) =>
      declared(`@font-face { font-family: A; src: url(a.woff2); unicode-range: ${range} }`)[0]!.latin
    expect(latin("U+0000-00FF, U+0131, U+0152-0153")).toBe(true)
    expect(latin("u+0061")).toBe(true)
    expect(latin("U+61")).toBe(true)
    expect(latin("U+0??")).toBe(true)
    expect(latin("U+0460-052F, U+1C80-1C88, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F")).toBe(false)
    expect(latin("U+0062-007A")).toBe(false)
    expect(latin("U+1??")).toBe(false)
    expect(latin("latin")).toBe(true)
  })

  test("a quoted url hides its delimiters; a rule inside @media, and one with no family, are handled", () => {
    expect(declared('@font-face { font-family: A; src: url("a;b}.woff2") format("woff2") }')[0]!.urls).toEqual([
      "a;b}.woff2",
    ])
    expect(
      declared("@media print { @font-face { font-family: M; src: url(m.woff2) } }").map((face) => face.family),
    ).toEqual(["M"])
    expect(declared("@font-face { src: url(x.woff2) }")).toEqual([])
  })

  test("a descriptor in a comment is not read, and rules come in source order", () => {
    expect(
      declared(
        "@font-face { font-family: A; /* font-weight: bold; */ src: url(a.woff2) } @font-face { font-family: B; src: url(b.woff2) }",
      ),
    ).toEqual([
      { family: "A", urls: ["a.woff2"], latin: true, adjusted: false },
      { family: "B", urls: ["b.woff2"], latin: true, adjusted: false },
    ])
  })
})

describe("where the rules go", () => {
  test("after the leading @charset, @import and @layer statements", () => {
    const css = '@charset "utf-8";\n@import "a.css";\n@layer a, b;\n:root { font-family: Inter }'
    expect(css.slice(0, scanCss(css).insertAt)).toBe('@charset "utf-8";\n@import "a.css";\n@layer a, b;')
  })

  test("a comment between the statements does not stop the search", () => {
    const css = "@layer reset;\n/* c */ @import url(x.css);\na { font-family: Z }"
    expect(css.slice(scanCss(css).insertAt)).toBe("\na { font-family: Z }")
  })

  test("an @import after a rule is not a leading statement", () => {
    const css = "a { color: red }\n@import 'late.css';"
    expect(scanCss(css).insertAt).toBe(0)
  })

  test("a block @layer is a rule", () => {
    expect(scanCss("@layer base { a { color: red } }").insertAt).toBe(0)
  })
})

test("system names", () => {
  expect(isSystemFamily("Helvetica Neue")).toBe(true)
  expect(isSystemFamily("  segoe   ui ")).toBe(true)
  expect(isSystemFamily("Inter")).toBe(false)
})

const STACKS = {
  "tailwind sans": `ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'`,
  "tailwind serif": `ui-serif, Georgia, Cambria, 'Times New Roman', Times, serif`,
  "tailwind mono": `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace`,
  "unocss sans": `ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"`,
  "unocss mono": `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`,
  courier: `Courier, monospace`,
}

describe("preflight stacks", () => {
  for (const [label, stack] of Object.entries(STACKS)) {
    test(`${label} leaves nothing to resolve`, () => {
      const names = scanCss(`:root { font-family: ${stack} }`).uses.flatMap((use) =>
        use.names.map((entry) => entry.name),
      )
      expect(names.length).toBeGreaterThan(0)
      expect(names.filter((name) => !isSystemFamily(name))).toEqual([])
    })
  }

  test("a system name listed in fonts.families is still asked for", async () => {
    const ctx = { rootDir: "/app", exists: () => false, load: async () => undefined }
    const options = await resolveOptions({ families: [{ name: "Noto Color Emoji" }] }, ctx)
    const resolver = createResolver({ options, builtIn: {}, report: () => {} })
    expect(isSystemFamily("Noto Color Emoji")).toBe(true)
    expect(resolver.listed("Noto Color Emoji")).toBeDefined()
    expect(resolver.listed("Segoe UI Emoji")).toBeUndefined()
  })
})
