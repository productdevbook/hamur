import { expect, test } from "bun:test"
import { mergeAttributes, parseDocumentTemplate } from "./document-template.ts"

const page = (head: string, body: string) =>
  `<!DOCTYPE html>\n<html lang="en">\n<head>\n${head}\n</head>\n<body class="embed" data-x='1'>\n${body}\n</body>\n</html>\n`

test("a template is cut at its html and body tags and its two markers", () => {
  expect(parseDocumentTemplate(page("<!--hamur-head-->", "<!--hamur-body-->"))).toEqual({
    start: "<!DOCTYPE html>\n",
    htmlAttrs: ' lang="en"',
    beforeHead: "\n<head>\n",
    afterHead: "\n</head>\n",
    bodyAttrs: ` class="embed" data-x='1'`,
    beforeBody: "\n",
    end: "\n</body>\n</html>\n",
  })
})

test("a template without an html tag keeps everything before the head marker", () => {
  const template = parseDocumentTemplate("<head><!--hamur-head--></head><body><!--hamur-body--></body>")!
  expect(template.htmlAttrs).toBeUndefined()
  expect(template.start).toBe("<head>")
  expect(template.bodyAttrs).toBe("")
})

test("a marker missing, doubled or outside its element is refused", () => {
  expect(parseDocumentTemplate(page("", "<!--hamur-body-->"))).toBeUndefined()
  expect(parseDocumentTemplate(page("<!--hamur-head-->", ""))).toBeUndefined()
  expect(parseDocumentTemplate(page("<!--hamur-head-->", "<!--hamur-body--><!--hamur-body-->"))).toBeUndefined()
  expect(parseDocumentTemplate(page("<!--hamur-body-->", "<!--hamur-head-->"))).toBeUndefined()
  expect(
    parseDocumentTemplate("<html><head></head><!--hamur-head--><body><!--hamur-body--></body></html>"),
  ).toBeUndefined()
  expect(
    parseDocumentTemplate("<html><head><!--hamur-head--></head><body></body><!--hamur-body--></html>"),
  ).toBeUndefined()
})

test("merged attributes keep the template's first and let the rendered value win for one name", () => {
  expect(mergeAttributes(" class=\"embed\" data-x='1'", 'class="wide" id="b"')).toBe(
    ' class="wide" data-x=\'1\' id="b"',
  )
  expect(mergeAttributes("", "")).toBe("")
  expect(mergeAttributes(" hidden", 'lang="fr"')).toBe(' hidden lang="fr"')
  expect(mergeAttributes(' CLASS="a"', 'class="b"')).toBe(' class="b"')
})

test("a quoted greater-than sign stays inside the opening tag", () => {
  const page = parseDocumentTemplate(
    `<html data-site='A > B'><head><!--hamur-head--></head><body data-label="Cart > Pay" class="shop"><!--hamur-body--></body></html>`,
  )!
  expect(page.htmlAttrs).toBe(" data-site='A > B'")
  expect(mergeAttributes(page.bodyAttrs, "")).toBe(' data-label="Cart > Pay" class="shop"')
  expect(page.beforeBody).toBe("")
})
