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
    expect(scan.declared).toEqual(["brand"])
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
