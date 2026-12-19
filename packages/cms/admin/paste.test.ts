import { describe, expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import { stringifyMarkdown } from "hamur/markdown"
import type { MdNode } from "hamur/markdown"
import { documentProblem, safeUrl } from "../src/body.ts"
import { pastedBlocks, pastedText, withoutInline } from "../src/paste.ts"

const { window } = new JSDOM("")
const paste = (html: string) => {
  const body = new window.DOMParser().parseFromString(html, "text/html").body as unknown as Element
  const blocks = pastedBlocks(body)
  expect(documentProblem(["root", {}, ...blocks], ["body"])).toBeUndefined()
  return blocks
}
const p = (...children: MdNode[]): MdNode => ["p", {}, ...children]

test("the styles and handlers a policy of the page reports are taken out, and nothing else is", () => {
  const parsed = (html: string) => new window.DOMParser().parseFromString(html, "text/html").body.innerHTML
  const html = `<p style="color: red"class='a'>on a = 1, style="x"<b ONCLICK=x() title="1 > 0 onclick=y">b</b><a href=/on/style=1 onclick='a("b")'>c</a><br/style="x"></p>`
  expect(parsed(withoutInline(html))).toBe(
    parsed(`<p class="a">on a = 1, style="x"<b title="1 > 0 onclick=y">b</b><a href="/on/style=1">c</a><br></p>`),
  )
  expect(
    withoutInline(
      '<STYLE type="a>b">p > a { color: red }\n</STYLE ><i title="<style>">a</i><style>b{}</style><p>c</p><style-x>d</style-x>',
    ),
  ).toBe('<i title="<style>">a</i><p>c</p><style-x>d</style-x>')
  expect(withoutInline("<p>a</p><style>b")).toBe("<p>a</p><style>b")
})

describe("pasted HTML", () => {
  test("keeps the elements a document has, with href, src, alt and title, and no other attribute", () => {
    expect(
      paste(
        '<h2 class="x" id="y" style="color:red">Hi</h2><p onclick="x()">A <b>bold</b> <i data-x="1">one</i>, <a href="/x" target="_blank" onclick="y()" title="T">link</a></p><img src="https://a.test/i.png" alt="I" onerror="x()" width="3">',
      ),
    ).toEqual([
      ["h2", {}, "Hi"],
      p("A ", ["strong", {}, "bold"], " ", ["em", {}, "one"], ", ", ["a", { href: "/x", title: "T" }, "link"]),
      p(["img", { src: "https://a.test/i.png", alt: "I" }]),
    ])
  })

  test("a script, style, form control or frame leaves nothing, and any other element its text", () => {
    expect(
      paste(
        '<style>p{}</style><script>alert(1)</script><iframe src="/x">x</iframe><svg onload="x()"><text>s</text></svg><custom-tag onclick="x()"><span>kept</span></custom-tag><button>b</button>',
      ),
    ).toEqual([p("kept")])
  })

  test("a link or image of another scheme is its text or nothing, however it is written", () => {
    for (const href of [
      "javascript:alert(1)",
      " JaVaScRiPt:alert(1)",
      "java\nscript:alert(1)",
      "data:text/html,x",
      "vbscript:x",
    ])
      expect([href, paste(`<a href="${href}">text</a>`)]).toEqual([href, [p("text")]])
    expect(paste('<img src="data:image/svg+xml,x" alt="x"><img src="javascript:x">')).toEqual([])
    expect(["mailto:a@b.test", "tel:1", "#x", "?a=b:c", "/a:b"].map((url) => safeUrl(url))).toEqual([
      true,
      true,
      true,
      true,
      true,
    ])
  })

  test("lists in lists, tables with rows of one width, code and quotes", () => {
    expect(paste("<ul><li>a<ul><li>b</li></ul></li><li><p>c</p></li></ul>")).toEqual([
      ["ul", {}, ["li", {}, "a", ["ul", {}, ["li", {}, "b"]]], ["li", {}, "c"]],
    ])
    expect(paste("<table><tr><td>A</td><td>B</td></tr><tr><td><p>1</p><p>2</p></td></tr></table>")).toEqual([
      [
        "table",
        {},
        ["thead", {}, ["tr", {}, ["th", {}, "A"], ["th", {}, "B"]]],
        ["tbody", {}, ["tr", {}, ["td", {}, "1 2"], ["td", {}]]],
      ],
    ])
    expect(paste("<pre>a\n  b</pre><blockquote>q</blockquote>")).toEqual([
      ["pre", {}, ["code", {}, "a\n  b\n"]],
      ["blockquote", {}, p("q")],
    ])
  })

  test("white space is one space, the ends of a block have none, and a <b> around the whole copy marks nothing", () => {
    expect(
      paste('<meta charset="utf-8"><b style="font-weight:normal"><p>  a\n\n b&nbsp; </p><p>c<br></p></b>'),
    ).toEqual([p("a b"), p("c")])
  })

  test("the line breaks at the ends of a text are dropped and those inside kept, however many there are", () => {
    const many = "<br>".repeat(20_000)
    const started = performance.now()
    expect(paste(`${many}a<b> ${many}</b>`)).toEqual([p("a")])
    expect(paste(`a${many}b`)[0]).toHaveLength(20_004)
    // real clock: it took over a minute when each break copied the line
    expect(performance.now() - started).toBeLessThan(10_000)
  })

  test("a table whose rows made as wide as the widest are more than a document holds is a paragraph for each row", () => {
    const wide = `<tr>${"<td>a</td>".repeat(250)}</tr>`
    const blocks = paste(`<table>${wide}${"<tr><td>b</td></tr>".repeat(250)}</table>`)
    expect(blocks).toHaveLength(251)
    expect(blocks[0]).toEqual(p(Array(250).fill("a").join(" ")))
    expect(blocks[250]).toEqual(p("b"))
  })

  test("nesting deeper than a document takes is read as its text", () => {
    const blocks = paste(`${"<blockquote>".repeat(300)}deep${"</blockquote>".repeat(300)}`)
    expect(stringifyMarkdown(["root", {}, ...blocks])).toContain("deep")
  })
})

test("plain text is paragraphs, a single line break stays in one, and markup is text", () => {
  expect(pastedText("a\r\nb\n\n\n<b>c</b>\n")).toEqual([p("a", ["br", {}], "b"), p("<b>c</b>")])
})
