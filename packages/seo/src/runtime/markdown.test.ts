import { describe, expect, test } from "bun:test"
import { htmlToMarkdown, pageInfo } from "./markdown.ts"

const base = "https://example.com/docs/page"
const convert = (html: string, rootId?: string) => htmlToMarkdown(html, { base, ...(rootId ? { rootId } : {}) })

describe("htmlToMarkdown, one case per conversion rule", () => {
  test("h1 to h6 are # to ######, on one line", () => {
    expect(convert("<h1>One</h1><h2>Two</h2><h3>Three</h3><h4>Four</h4><h5>Five</h5><h6>Six</h6>")).toBe(
      "# One\n\n## Two\n\n### Three\n\n#### Four\n\n##### Five\n\n###### Six\n",
    )
    expect(convert("<h2>A\n   <em>b</em><br>c</h2>")).toBe("## A *b* c\n")
  })

  test("p is a paragraph with blank lines around it, and white space collapses", () => {
    expect(convert("<p>First   line\n  continues.</p><p>Second.</p>")).toBe("First line continues.\n\nSecond.\n")
  })

  test("br is two spaces and a newline", () => {
    expect(convert("<p>one<br>two</p>")).toBe("one  \ntwo\n")
  })

  test("strong and b are **, em and i are *", () => {
    expect(convert("<p><strong>a</strong> <b>b</b> <em>c</em> <i>d</i></p>")).toBe("**a** **b** *c* *d*\n")
    expect(convert("<p>x<strong> padded </strong>y</p>")).toBe("x **padded** y\n")
  })

  test("inline code is in backticks, and a code holding backticks gets longer runs", () => {
    expect(convert("<p>Use <code>a + b</code>.</p>")).toBe("Use `a + b`.\n")
    expect(convert("<p><code>a`b</code></p>")).toBe("``a`b``\n")
    expect(convert("<p><code>`x`</code></p>")).toBe("`` `x` ``\n")
  })

  test("pre with code is a fenced block with the language of class language-x", () => {
    expect(convert('<pre><code class="language-ts">const a = 1 &lt; 2;\n\nlet b;\n</code></pre>')).toBe(
      "```ts\nconst a = 1 < 2;\n\nlet b;\n```\n",
    )
    expect(convert("<pre>plain\n  text</pre>")).toBe("```\nplain\n  text\n```\n")
    expect(convert("<pre><code>a ``` b</code></pre>")).toBe("````\na ``` b\n````\n")
  })

  test("a is [text](href) with href made absolute, and only the text without an href", () => {
    expect(
      convert(
        '<p><a href="/about">About</a> <a href="next">Next</a> <a href="https://other.test/x">Out</a> <a href="#top">Top</a></p>',
      ),
    ).toBe(
      "[About](https://example.com/about) [Next](https://example.com/docs/next) [Out](https://other.test/x) [Top](https://example.com/docs/page#top)\n",
    )
    expect(convert('<p><a>Bare</a> <a href="javascript:void(0)">Script</a></p>')).toBe("Bare Script\n")
  })

  test("img is ![alt](src) with src absolute, and left out without a src", () => {
    expect(convert('<p><img src="/logo.png" alt="The logo"><img alt="none"></p>')).toBe(
      "![The logo](https://example.com/logo.png)\n",
    )
  })

  test("ul and ol are - and 1. items, nested lists indented by the marker's width", () => {
    expect(convert("<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>")).toBe("- a\n  - b\n- c\n")
    expect(convert("<ol><li>a<ol><li>b</li></ol></li><li>c</li></ol>")).toBe("1. a\n   1. b\n2. c\n")
    expect(convert('<ol start="3"><li>x</li><li>y</li></ol>')).toBe("3. x\n4. y\n")
    expect(convert("<ul><li>one<li>two</ul>")).toBe("- one\n- two\n")
  })

  test("blockquote puts > on each line", () => {
    expect(convert("<blockquote><p>One.</p><p>Two.</p></blockquote>")).toBe("> One.\n>\n> Two.\n")
  })

  test("table is a pipe table with the first row as header, and | in a cell is written \\|", () => {
    expect(
      convert(
        "<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>x | y</td></tr><tr><td>2</td></tr></tbody></table>",
      ),
    ).toBe("| A | B |\n| --- | --- |\n| 1 | x \\| y |\n| 2 |  |\n")
  })

  test("hr is ---", () => {
    expect(convert("<p>a</p><hr><p>b</p>")).toBe("a\n\n---\n\nb\n")
  })

  test("script, style, nav, noscript, template, svg, iframe, form and button are dropped with their content", () => {
    const dropped =
      "<script>alert(1)</script><style>p{}</style><nav>Menu</nav><noscript>No JS</noscript><template>T</template><svg><title>S</title><text>S</text></svg><iframe>I</iframe><form><input>Send</form><button>Go</button>"
    expect(convert(`<p>Kept</p>${dropped}<p>Also kept</p>`)).toBe("Kept\n\nAlso kept\n")
  })

  test("any other element gives its content", () => {
    expect(convert("<div><section><span>in a <mark>span</mark></span></section></div>")).toBe("in a span\n")
  })

  test("entities are decoded", () => {
    expect(convert("<p>Tom &amp; Jerry &lt;3 &#169; &copy; &unknown;</p>")).toBe("Tom & Jerry <3 © © &unknown;\n")
  })
})

describe("what is converted", () => {
  const page =
    '<!doctype html><html><head><title>T</title><meta name="description" content="D"></head><body><header>Head</header><div id="__hamur"><main><h1>About</h1><p>Text</p></main><aside>Side</aside></div><footer>Foot</footer></body></html>'

  test("the <main> of the page", () => {
    expect(convert(page, "__hamur")).toBe("# About\n\nText\n")
  })

  test("the app root element when there is no <main>", () => {
    expect(
      convert(
        '<html><head><title>T</title></head><body><p>Out</p><div id="__hamur"><h1>In</h1><p>Root</p></div></body></html>',
        "__hamur",
      ),
    ).toBe("# In\n\nRoot\n")
  })

  test("the body without either, and nothing for an empty page", () => {
    expect(convert("<html><head><title>T</title></head><body><h1>Body</h1></body></html>")).toBe("# Body\n")
    expect(convert("<html><head></head><body></body></html>")).toBe("")
  })
})

describe("pageInfo", () => {
  test("reads the title, the description and the robots meta", () => {
    expect(
      pageInfo(
        '<html><head><title>  A &amp;\n B </title><meta name="description" content="About  it"><meta name="robots" content="noindex, nofollow"></head><body><svg><title>no</title></svg></body></html>',
      ),
    ).toEqual({
      title: "A & B",
      description: "About it",
      noindex: true,
    })
    expect(pageInfo("<html><head></head><body></body></html>")).toEqual({ noindex: false })
    expect(pageInfo('<meta name="robots" content="index, follow">').noindex).toBe(false)
  })
})
