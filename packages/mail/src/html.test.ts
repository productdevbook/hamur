import { describe, expect, test } from "bun:test"
import { htmlToText, mailHtml } from "./html.ts"

const site = { origin: "https://acme.dev", baseURL: "/" }

describe("mailHtml", () => {
  test("scripts, hydration markers and preloads are dropped; text, attributes and conditional comments stay", () => {
    expect(
      mailHtml(
        `<!--[--><link rel="preload" as="image" href="/a.png"/><h1 _hk=00 style="color:red" title="a > b <!-- c">Welcome, <!-- -->Ada &lt;!-- x</h1><!--]--><p jsaction="click:;" ngh="0" class='x'>y</p><script id="s">if (a < b) "</p>"</script><!--[if mso]><br><![endif]-->`,
        site,
      ),
    ).toBe(
      `<h1 style="color:red" title="a > b <!-- c">Welcome, Ada &lt;!-- x</h1><p class='x'>y</p><!--[if mso]><br><![endif]-->`,
    )
  })

  test("an app path in href and src is absolute; every other value stays as written", () => {
    expect(mailHtml(`<a href="/a?b=1&amp;c">x</a><img src=/logo.png alt="/x"><a href='/'>y</a>`, site)).toBe(
      `<a href="https://acme.dev/a?b=1&amp;c">x</a><img src=https://acme.dev/logo.png alt="/x"><a href='https://acme.dev/'>y</a>`,
    )
    const kept = `<a href="//cdn.dev/x">a</a><a href="#top">b</a><a href="mailto:a@b.c">c</a><img src="cid:logo"><a href>d</a>`
    expect(mailHtml(kept, site)).toBe(kept)
  })

  test("app.baseURL is added once", () => {
    const docs = { origin: "https://acme.dev", baseURL: "/docs/" }
    const href = (path: string) => mailHtml(`<a href="${path}">x</a>`, docs)
    expect(href("/dashboard")).toBe('<a href="https://acme.dev/docs/dashboard">x</a>')
    expect(href("/docs/_hamur/logo.png")).toBe('<a href="https://acme.dev/docs/_hamur/logo.png">x</a>')
    expect(href("/docs")).toBe('<a href="https://acme.dev/docs">x</a>')
    expect(href("/docsearch")).toBe('<a href="https://acme.dev/docs/docsearch">x</a>')
  })
})

describe("htmlToText", () => {
  const cases: Array<[string, string, string]> = [
    ["block elements end a line", "<div><h1>A</h1>\n  <p>B  c</p></div>d", "A\nB c\nd"],
    ["<br> breaks, and runs of blank lines are kept to one", "a<br>b<br><br><br><br>c", "a\nb\n\nc"],
    ["<li> starts with a dash", "<ul><li>a</li><li><p>b</p></li></ul>c", "- a\n- b\nc"],
    [
      "a link is its text and its URL",
      `see <a href="https://x.dev/?a=1&amp;b">the <b>page</b> </a>now`,
      "see the page (https://x.dev/?a=1&b) now",
    ],
    ["a link whose text is its URL is the URL", `<a href="https://x.dev">https://x.dev</a>.`, "https://x.dev."],
    ["a link with no href is its text", `<a name="top">Top</a>`, "Top"],
    [
      "a linked image is its alt",
      `<a href="https://x.dev"><img src="l.png" alt="Acme &amp; co"></a>`,
      "Acme & co (https://x.dev)",
    ],
    ["a linked image without alt is the URL", `<a href="https://x.dev"><img src="l.png"></a>`, "https://x.dev"],
    ["table cells are separated", "<table><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></table>", "a b\nc"],
    [
      "<head>, <script>, <style> and comments are dropped",
      "<head><title>t</title></head><body><style>p > a {}</style><!-- no -->a<script>x < y</script></body>",
      "a",
    ],
    [
      "entities are decoded",
      "&lt;b&gt; &amp;lt; &#305;&#x131; &Uuml;&uuml; &hellip; &nope; &#0;",
      "<b> &lt; ıı Üü … &nope; �",
    ],
    ["a < that starts no tag is text", "1 < 2", "1 < 2"],
  ]
  for (const [name, html, text] of cases) test(name, () => expect(htmlToText(html)).toBe(text))
})
