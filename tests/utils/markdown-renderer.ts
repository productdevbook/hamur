import { expect } from "bun:test"
import type { MdRoot } from "hamur/markdown"

/** One document for every adapter's `MarkdownRenderer` server-render test. */
export const MARKDOWN_AST: MdRoot = [
  "root",
  {},
  ["h1", { id: "about" }, "About"],
  [
    "p",
    {},
    "See ",
    ["a", { href: "/blog", title: "Blog" }, "the blog"],
    ", ",
    ["a", { href: "https://example.com/" }, "out"],
    " and ",
    ["a", { href: "javascript:alert(1)" }, "bad"],
    ".",
  ],
  ["ul", {}, ["li", { checked: true }, "done"]],
  ["pre", { language: "ts" }, ["code", {}, "a < b"]],
  ["script", {}, "alert(2)"],
  ["img", { src: "/a.png", alt: "A", onerror: "alert(3)" }],
  ["html", {}, "<script>alert(4)</script>"],
]

/** Props every library would read as a DOM property, a style, a key or a ref, on an element with one plain attribute. */
export const PROPERTY_AST: MdRoot = [
  "root",
  {},
  [
    "p",
    {
      innerHTML: "<img src=x onerror=alert(5)>",
      textContent: "gone",
      "prop:innerHTML": "<b>p</b>",
      ".innerHTML": "<b>d</b>",
      style: "color:red",
      key: "k",
      ref: "r",
      dangerouslySetInnerHTML: "d",
      title: "kept",
    },
    "props",
  ],
]

/** The server HTML of `PROPERTY_AST`: only `title` is written, the text is kept. */
export function expectPropertyHtml(rendered: string): void {
  expect(clean(rendered)).toMatch(/<p title="kept">props<\/p>/)
}

// Solid's server render writes a class value with a trailing space.
const clean = (html: string) =>
  html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, "")
    .replace(/\s+>/g, ">")
    .replace(/ class="([^"]*?) "/g, ' class="$1"')

const anchor = (html: string, text: string) => html.match(new RegExp(`<a\\b([^>]*)>${text}</a>`))?.[1] ?? ""

/** The server HTML of `MARKDOWN_AST`, after removing hydration comments and keys: elements by tag, an internal link through `Link`, a blocked scheme as `#`, no script, no handler and no `html` node without the `raw` prop. */
export function expectMarkdownHtml(rendered: string): void {
  const html = clean(rendered)
  expect(html).toMatch(/<h1\b[^>]*\bid="about"[^>]*>About<\/h1>/)
  expect(anchor(html, "the blog")).toContain('href="/blog"')
  expect(anchor(html, "the blog")).toContain('title="Blog"')
  expect(anchor(html, "the blog")).toContain("data-hamur-prefetch")
  expect(anchor(html, "out")).toContain('href="https://example.com/"')
  expect(anchor(html, "out")).not.toContain("data-hamur-prefetch")
  expect(anchor(html, "bad")).toContain('href="#"')
  expect(html).toMatch(/<li\b[^>]*class="task-list-item"[^>]*><input\b[^>]*type="checkbox"[^>]*>/)
  expect(html.match(/<input\b[^>]*>/)?.[0]).toMatch(/\bchecked\b/)
  expect(html).toMatch(/<pre\b[^>]*><code\b[^>]*class="language-ts"[^>]*>a &lt; b<\/code><\/pre>/)
  expect(html).not.toMatch(/<script\b[^>]*>alert\(2\)/)
  expect(html).toContain("alert(2)")
  expect(html).toMatch(/<img\b[^>]*src="\/a.png"/)
  expect(html).not.toContain("onerror")
  expect(html).not.toContain("alert(4)")
  expect(html).not.toContain("hamur-html")
}

/** A component node with a `title` slot, an inline component inside its default slot, and a name no component resolves. */
export const COMPONENT_AST: MdRoot = [
  "root",
  {},
  [
    "alert",
    { type: "info", onclick: "alert(6)" },
    ["p", {}, "Body ", ["badge", { color: "green" }, "New"]],
    ["template", { slot: "title" }, ["p", {}, "Heads up"]],
  ],
  ["unregistered", {}, ["p", {}, "kept"]],
]

/**
 * The server HTML of `COMPONENT_AST` through each library's test `Alert`
 * (`<div data-type={type}><div class="title">{title slot}</div><div class="body">{default slot}</div></div>`)
 * and `Badge` (`<span data-color={color}>{default slot}</span>`); the unresolved name renders its children.
 */
export function expectComponentHtml(rendered: string): void {
  const html = clean(rendered)
  expect(html).toMatch(
    /<div\b[^>]*data-type="info"[^>]*><div\b[^>]*class="title"[^>]*><p\b[^>]*>Heads up<\/p><\/div><div\b[^>]*class="body"[^>]*><p\b[^>]*>Body <span\b[^>]*data-color="green"[^>]*>New<\/span><\/p><\/div><\/div>/,
  )
  expect(html).toMatch(/<p\b[^>]*>kept<\/p>/)
  expect(html).not.toMatch(/<(alert|badge|template|unregistered)\b/)
  expect(html).not.toContain("alert(6)")
}
