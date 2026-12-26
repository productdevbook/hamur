import { expect, test } from "bun:test"
import { minifyHtml } from "./minify-html.ts"

test("removes a line break between block tags and keeps the space between inline tags", () => {
  expect(minifyHtml("<div>\n  <p>a</p>\n  <p>b</p>\n</div>")).toBe("<div><p>a</p><p>b</p></div>")
  expect(minifyHtml("<span>a</span>\n<span>b</span>")).toBe("<span>a</span>\n<span>b</span>")
  expect(minifyHtml("<p>a <b>x</b> <i>y</i></p>")).toBe("<p>a <b>x</b> <i>y</i></p>")
  expect(minifyHtml("<span>a</span>\n<div>b</div>")).toBe("<span>a</span><div>b</div>")
})

test("never reads inside pre, textarea, script, style and template", () => {
  const pre = "<pre>\n<b>a</b>\n  <b>b</b>\n</pre>"
  expect(minifyHtml(`<div>\n${pre}\n</div>`)).toBe(`<div>${pre}</div>`)
  const area = "<textarea>\n</textarea>"
  expect(minifyHtml(area)).toBe(area)
  const script = '<script>if (a < b) {\n  x = "<div>\\n</div>";\n}</script>'
  expect(minifyHtml(`<head>\n${script}\n</head>`)).toBe(`<head>${script}</head>`)
  const template = "<template>\n<div>\n</div>\n<template>\n<p>\n</p>\n</template>\n</template>"
  expect(minifyHtml(`<body>\n${template}\n</body>`)).toBe(`<body>${template}</body>`)
  const style = "<style>\na { color: red }\n</style>"
  expect(minifyHtml(`<head>\n${style}\n</head>`)).toBe(`<head>${style}</head>`)
})

test("a quoted > in an attribute does not end the tag, and a lone < is text", () => {
  expect(minifyHtml('<div title="a>b">\n<p>1 < 2</p>\n</div>')).toBe('<div title="a>b"><p>1 < 2</p></div>')
})

test("whitespace without a line break, or next to text, stays", () => {
  expect(minifyHtml("<div> <p>a</p> </div>")).toBe("<div> <p>a</p> </div>")
  expect(minifyHtml("<div>a\n<p>b</p></div>")).toBe("<div>a\n<p>b</p></div>")
})

test("a template's markers count as tags", () => {
  expect(
    minifyHtml(
      "<!DOCTYPE html>\n<html>\n<head>\n<!--hamur-head-->\n</head>\n<body>\n<!--hamur-body-->\n</body>\n</html>\n",
    ),
  ).toBe("<!DOCTYPE html><html><head><!--hamur-head--></head><body><!--hamur-body--></body></html>\n")
})

test("a line break beside a nonbreaking space is visible content", () => {
  expect(minifyHtml("<p>\n\u00a0</p>\n<p>\t\f\n</p>")).toBe("<p>\n\u00a0</p><p></p>")
})
