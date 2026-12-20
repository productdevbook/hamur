import { afterEach, describe, expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { setLinkProtocols } from "../shared/url.ts"
import { parseMarkdown } from "./parse.ts"
import { renderMarkdownAst } from "./render.ts"
import type { MdNode, MdRoot } from "./ast.ts"

const CORPUS = `${import.meta.dir}/fixtures/corpus`

/** Hamur keeps letters of every script in heading ids; Bun's `headings.ids` drops non-ASCII. Bun's id, then Hamur's, in document order. */
const HEADING_IDS: Record<string, Array<[string, string]>> = {
  "07-unicode-headings.md": [
    ["ber-caf", "über-café"],
    ["", "中文-标题"],
  ],
}

/** Whitespace next to a tag is not compared, and `'` is the same character whether written bare, as `&#x27;` or as `&#39;`. */
const normalise = (html: string): string =>
  html
    .replace(/\s*(<[^>]*>)\s*/g, "$1")
    .replace(/&#x27;|&#39;/g, "'")
    .trim()

describe("the corpus renders as Bun.markdown.html does", () => {
  const files = readdirSync(CORPUS)
    .filter((file) => file.endsWith(".md"))
    .sort()

  test("has 30 files", () => {
    expect(files.length).toBe(30)
  })

  for (const file of files) {
    test(file, async () => {
      const source = await Bun.file(`${CORPUS}/${file}`).text()
      let expected = Bun.markdown.html(source, { autolinks: true, headings: { ids: true } })
      for (const [bun, hamur] of HEADING_IDS[file] ?? []) {
        expect(expected).toContain(`id="${bun}"`)
        expected = expected.replace(`id="${bun}"`, `id="${hamur}"`)
      }
      const { ast } = await parseMarkdown(source, { html: true, highlight: false })
      expect(normalise(renderMarkdownAst(ast, { html: true }))).toBe(normalise(expected))
    })
  }
})

describe("renderMarkdownAst", () => {
  afterEach(() => setLinkProtocols())

  test("escapes text and attribute values and writes html nodes as they are only with html: true", () => {
    expect(renderMarkdownAst(["p", {}, `<script>a & "b" 'c'</script>`])).toBe(
      `<p>&lt;script&gt;a &amp; &quot;b&quot; 'c'&lt;/script&gt;</p>`,
    )
    expect(renderMarkdownAst(["a", { href: "/x", title: `"'<>&` }, "t"])).toBe(
      `<a href="/x" title="&quot;&#39;&lt;&gt;&amp;">t</a>`,
    )
    expect(renderMarkdownAst(["html", {}, `<div onclick="x">&amp;</div>\n`], { html: true })).toBe(
      `<div onclick="x">&amp;</div>\n`,
    )
    expect(renderMarkdownAst(["root", {}, ["p", {}, "a"], ["html", {}, "<script>alert(1)</script>"]])).toBe("<p>a</p>")
  })

  test("writes only lowercase HTML attribute names and xlink:href, never a DOM property, style, key or ref", () => {
    const props = {
      innerHTML: "<img src=x onerror=alert(1)>",
      textContent: "x",
      "prop:innerHTML": "y",
      ".innerHTML": "z",
      "^x": "w",
      style: "color:red",
      key: "k",
      ref: "r",
      dangerouslySetInnerHTML: "d",
      "on-x": "o",
      title: "t",
      "data-x": "1",
      "aria-label": "l",
    }
    expect(renderMarkdownAst(["p", props, "t"])).toBe(`<p title="t" data-x="1" aria-label="l">t</p>`)
    expect(renderMarkdownAst(["x-icon", { "xlink:href": "javascript:x", viewBox: "0 0 1 1" }])).toBe(
      `<x-icon xlink:href="#"></x-icon>`,
    )
  })

  test("link destinations and titles have their backslash escapes and character references decoded before the scheme check", async () => {
    const { ast } = await parseMarkdown(
      `[a](/a&amp;b) [d](/a\\_b "t\\"q &copy;") ![i](/&#65;&#x42;&bogus;.png) [j](&#106;avascript:x)\n`,
    )
    expect(ast).toEqual([
      "root",
      {},
      [
        "p",
        {},
        ["a", { href: "/a&b" }, "a"],
        " ",
        ["a", { href: "/a_b", title: `t"q ©` }, "d"],
        " ",
        ["img", { src: "/AB&bogus;.png", alt: "i" }],
        " ",
        ["a", { href: "javascript:x" }, "j"],
      ],
    ])
    expect(renderMarkdownAst(ast)).toBe(
      `<p><a href="/a&amp;b">a</a> <a href="/a_b" title="t&quot;q ©">d</a> <img src="/AB&amp;bogus;.png" alt="i" /> <a href="#">j</a></p>`,
    )
  })

  test("markdown.html false keeps CommonMark autolinks while source HTML stays text", async () => {
    const { ast } = await parseMarkdown("<https://x.y/a> <a@b.co> <b>c</b>\n")
    expect(renderMarkdownAst(ast)).toBe(
      `<p><a href="https://x.y/a">https://x.y/a</a> <a href="mailto:a@b.co">a@b.co</a> &lt;b&gt;c&lt;/b&gt;</p>`,
    )
  })

  test("markdown.html false gives source HTML as escaped text", async () => {
    const { ast } = await parseMarkdown(`<div>x</div>\n\na <b onclick="go()">c</b>\n`)
    expect(renderMarkdownAst(ast)).toBe(
      `<p>&lt;div&gt;x&lt;/div&gt;</p><p>a &lt;b onclick=&quot;go()&quot;&gt;c&lt;/b&gt;</p>`,
    )
  })

  test("href and src with a scheme app.linkProtocols does not list give # and nothing", async () => {
    const { ast } = await parseMarkdown(
      "[a](javascript:alert(1)) [b](JAVASCRIPT:x) ![c](data:text/html,x) [d](mailto:a@b.c) [e](/p)\n",
    )
    expect(renderMarkdownAst(ast)).toBe(
      `<p><a href="#">a</a> <a href="#">b</a> <img src="" alt="c" /> <a href="mailto:a@b.c">d</a> <a href="/p">e</a></p>`,
    )
    setLinkProtocols(["https", "data"])
    expect(renderMarkdownAst(["img", { src: "data:image/png;base64,AA==", alt: "" }])).toBe(
      `<img src="data:image/png;base64,AA==" alt="" />`,
    )
  })

  test("percent-encodes URLs as Bun.markdown.html does", () => {
    expect(renderMarkdownAst(["a", { href: "/ü b?x=1&y='2'" }, "t"])).toBe(
      `<a href="/%C3%BC%20b?x=1&amp;y=&#39;2&#39;">t</a>`,
    )
  })

  test("writes boolean props bare when true and leaves them out when false or null", () => {
    expect(renderMarkdownAst(["x-box", { open: true, hidden: false, title: null, size: 2 }, "a"])).toBe(
      `<x-box open size="2">a</x-box>`,
    )
  })

  test("renders a component through options.components, else as its children, never a Markdown element", () => {
    const components = {
      alert: (props: Record<string, unknown>, children: string) => `<div class="alert-${props.type}">${children}</div>`,
      p: () => "no",
    }
    const node = ["root", {}, ["alert", { type: "info" }, ["p", {}, "Hi <you>"]]] as const
    expect(renderMarkdownAst(node as never, { components })).toBe(`<div class="alert-info"><p>Hi &lt;you&gt;</p></div>`)
    expect(renderMarkdownAst(node as never)).toBe(`<p>Hi &lt;you&gt;</p>`)
  })

  test("writes a pre's other props as checked attributes, its style only with html: true, and no event handler", () => {
    const pre: MdNode = [
      "pre",
      { language: "ts", class: "shiki", style: "position:fixed", tabindex: "0", onclick: "x", "data-a": "<" },
      ["code", {}, "a"],
    ]
    expect(renderMarkdownAst(pre)).toBe(
      `<pre class="shiki" tabindex="0" data-a="&lt;"><code class="language-ts">a</code></pre>`,
    )
    expect(renderMarkdownAst(pre, { html: true })).toBe(
      `<pre class="shiki" tabindex="0" data-a="&lt;" style="position:fixed"><code class="language-ts">a</code></pre>`,
    )
  })

  test("writes language on the code child, not pre's other props, and task items as Bun does", () => {
    expect(
      renderMarkdownAst([
        "pre",
        { language: "ts", filename: "a.ts", highlights: [1], meta: "[a.ts] {1}" },
        ["code", {}, "a < b"],
      ]),
    ).toBe(`<pre><code class="language-ts">a &lt; b</code></pre>`)
    expect(renderMarkdownAst(["li", { checked: true }, "done"])).toBe(
      `<li class="task-list-item"><input type="checkbox" class="task-list-item-checkbox" disabled checked>done</li>`,
    )
    expect(renderMarkdownAst([["hr", {}], ["br", {}], "x"])).toBe("<hr /><br />x")
  })

  test("renders a tag outside the Markdown elements and custom element names as its children only", () => {
    for (const tag of [
      "script",
      "style",
      "iframe",
      "object",
      "embed",
      "base",
      "meta",
      "link",
      "form",
      "frame",
      "noscript",
      "plaintext",
      "xmp",
      "noembed",
      "noframes",
      "SCRIPT",
      "a><script",
      "alert",
    ]) {
      expect(renderMarkdownAst([tag, { srcdoc: "<script>x()</script>", src: "/x.js" }, "alert(1) <b>"])).toBe(
        "alert(1) &lt;b&gt;",
      )
    }
    expect(renderMarkdownAst(["x-card", { title: "t" }, "in"])).toBe(`<x-card title="t">in</x-card>`)
  })

  test("leaves out on* attributes and checks every URL attribute and each srcset candidate", () => {
    const js = "javascript:alert(1)"
    expect(
      renderMarkdownAst([
        "a",
        {
          href: "/x",
          onclick: "a()",
          ONMOUSEOVER: "b()",
          "xlink:href": js,
          formaction: js,
          action: js,
          poster: js,
          cite: js,
          data: js,
          ping: js,
          background: js,
        },
        "t",
      ]),
    ).toBe(`<a href="/x" xlink:href="#" formaction="" action="" poster="" cite="" data="" ping="" background="">t</a>`)
    expect(renderMarkdownAst(["img", { src: "/a.png", srcset: `/a.png 1x, ${js} 2x, /ü.png 3x`, alt: "" }])).toBe(
      `<img src="/a.png" srcset="/a.png 1x, /%C3%BC.png 3x" alt="" />`,
    )
  })
})

test("markdown.headingLinks writes anchors into the AST that renderMarkdownAst prints", async () => {
  const source = "# T\n\n## A *b*\n\n##### Deep\n"
  const prepend = await parseMarkdown(source, { headingLinks: "prepend" })
  expect(prepend.ast[3]).toEqual([
    "h2",
    { id: "a-b" },
    ["a", { class: "heading-anchor", href: "#a-b", "aria-hidden": "true", $headingLink: "prepend" }, "#"],
    "A ",
    ["em", {}, "b"],
  ])
  expect(renderMarkdownAst(prepend.ast)).toBe(
    '<h1 id="t">T</h1><h2 id="a-b"><a class="heading-anchor" href="#a-b" aria-hidden="true">#</a>A <em>b</em></h2><h5 id="deep">Deep</h5>',
  )
  expect(prepend.text).toBe("T A b Deep")
  expect(prepend.headings[1]).toEqual({ depth: 2, id: "a-b", text: "A b" })

  const wrap = await parseMarkdown(source, { headingLinks: "wrap", headingLinkDepth: [2, 5] })
  expect(renderMarkdownAst(wrap.ast)).toBe(
    '<h1 id="t">T</h1><h2 id="a-b"><a href="#a-b">A <em>b</em></a></h2><h5 id="deep"><a href="#deep">Deep</a></h5>',
  )

  expect(renderMarkdownAst((await parseMarkdown(source)).ast)).toBe(
    '<h1 id="t">T</h1><h2 id="a-b">A <em>b</em></h2><h5 id="deep">Deep</h5>',
  )
})

test("a hook's html node renders as HTML with html: true and as its source text otherwise", () => {
  const ast: MdRoot = [
    "root",
    {},
    ["pre", { language: "ts" }, ["code", {}, ["html", { text: "a < b\n" }, "<b>a</b>\n"]]],
  ]
  expect(renderMarkdownAst(ast, { html: true })).toBe('<pre><code class="language-ts"><b>a</b>\n</code></pre>')
  expect(renderMarkdownAst(ast)).toBe('<pre><code class="language-ts">a &lt; b\n</code></pre>')
})
