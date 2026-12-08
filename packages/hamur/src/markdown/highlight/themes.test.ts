import { expect, test } from "bun:test"
import { highlightThemeCss, THEME_NAMES } from "./themes.ts"

const block = (css: string, opener: string): string => {
  const start = css.indexOf(opener)
  expect(start).not.toBe(-1)
  return css.slice(start, css.indexOf("\n}", start))
}

test("the default theme writes light variables on :root and the dark set under the media query and data-theme", () => {
  const css = highlightThemeCss()
  expect(block(css, ":root {")).toContain("--tok-keyword: #8b3dbb;")
  expect(block(css, '@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {')).toContain(
    "--tok-keyword: #c792ea;",
  )
  expect(block(css, ':root[data-theme="dark"] {')).toContain("--tok-keyword: #c792ea;")
  for (const name of [
    "keyword",
    "string",
    "number",
    "comment",
    "function",
    "type",
    "variable",
    "property",
    "operator",
    "punctuation",
    "tag",
    "attribute",
    "regexp",
    "constant",
    "builtin",
    "meta",
  ]) {
    expect(css).toContain(`--tok-${name}:`)
    expect(css).toContain(`.tok-${name} { color: var(--tok-${name}); }`)
  }
  for (const name of ["line-highlight", "line-added", "line-removed"]) expect(css).toContain(`--tok-${name}:`)
  expect(css).toContain(".line-added { background: var(--tok-line-added); }")
  expect(css).toContain(".line-removed { background: var(--tok-line-removed); }")
})

test("a theme without dark has no dark rules, and each shipped theme has its own colours", () => {
  const css = highlightThemeCss({ light: "github-light" })
  expect(css).toContain("--tok-keyword: #cf222e;")
  expect(css).not.toContain("prefers-color-scheme")
  expect(css).not.toContain("data-theme")
  const colours = THEME_NAMES.map((name) => /--tok-keyword: (#\w+);/.exec(highlightThemeCss({ light: name }))![1])
  expect(THEME_NAMES).toEqual(["hamur-light", "hamur-dark", "github-light", "github-dark"])
  expect(new Set(colours).size).toBe(4)
})

test("an unknown theme name is an error that lists the valid names", () => {
  expect(() => highlightThemeCss({ light: "nord" })).toThrow(
    "HAMUR_E1317 markdown.highlight.theme: nord is not a theme (have: hamur-light, hamur-dark, github-light, github-dark)",
  )
  expect(() => highlightThemeCss({ light: "hamur-light", dark: "nord" })).toThrow(
    "HAMUR_E1317 markdown.highlight.theme: nord is not a theme",
  )
})
