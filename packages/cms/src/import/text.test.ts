import { expect, test } from "bun:test"
import type { MdNode } from "hamur/markdown"
import { documentProblem } from "../body.ts"
import { plainText } from "./html.ts"
import { Tally } from "./tally.ts"
import { textBlocks } from "./text.ts"

const SAVED: Record<string, string> = {
  "20": "<!-- wp:paragraph --><p>Saved</p><!-- /wp:paragraph -->",
  "21": '<!-- wp:block {"ref":21} /--><!-- wp:block {"ref":21} /-->',
}

function read(content: string) {
  const [shortcodes, blocks, dropped] = [new Tally(), new Tally(), new Tally()]
  const text = textBlocks(content, {
    where: "here",
    savedBlock: (id) => SAVED[id],
    gallery: (ids = ["1", "2"]) => ids.map((id) => ({ src: `/${id}.jpg`, alt: id })),
    shortcodes,
    blocks,
    dropped,
  })
  if ("problem" in text) throw new Error(text.problem)
  expect(documentProblem(["root", {}, ...text.blocks], ["body"])).toBeUndefined()
  const counts = (tally: Tally) => Object.fromEntries([...tally.names].map(([name, { count }]) => [name, count]))
  return { body: text.blocks, shortcodes: counts(shortcodes), blocks: counts(blocks), dropped: counts(dropped) }
}
const p = (...children: MdNode[]): MdNode => ["p", {}, ...children]
const img = (src: string, alt = ""): MdNode => ["img", { src, alt }]
const a = (href: string, text = href): MdNode => ["a", { href }, text]
const br: MdNode = ["br", {}]

test("the classic editor's blank lines are paragraphs and its newlines line breaks", () => {
  const { body } = read(
    "First line\nsecond <b>line</b>\n\n<ul>\n<li>one</li>\n<li>two</li>\n</ul>\n<h2>Title</h2>\nafter<br>\nit\n\n<pre>a\n\nb</pre>",
  )
  expect(body).toEqual([
    p("First line", br, "second ", ["strong", {}, "line"]),
    ["ul", {}, ["li", {}, "one"], ["li", {}, "two"]],
    ["h2", {}, "Title"],
    p("after", br, "it"),
    ["pre", {}, ["code", {}, "a\n\nb\n"]],
  ])
})

test("captions, galleries, embeds and players have a counterpart; any other shortcode stays as its text", () => {
  const { body, shortcodes } = read(
    [
      '[caption id="c" width="300"]<a href="/b.jpg"><img src="b.jpg"></a> The caption[/caption]',
      '[gallery ids="5,6"]',
      "[gallery]",
      "[embed]https://video.example/1[/embed]",
      '[audio mp3="https://old.example/a.mp3"][/audio]',
      '[price currency="EUR"]12[/price] [[literal]] <code>[code]</code> so [sic], and [see note 1]',
      "[price]",
    ].join("\n\n"),
  )
  expect(body).toEqual([
    p(img("b.jpg"), br, "The caption"),
    p(img("/5.jpg", "5")),
    p(img("/6.jpg", "6")),
    p(img("/1.jpg", "1")),
    p(img("/2.jpg", "2")),
    p(a("https://video.example/1")),
    p(a("https://old.example/a.mp3")),
    p('[price currency="EUR"]12[/price] [literal] ', ["code", {}, "[code]"], " so [sic], and [see note 1]"),
    p("[price]"),
  ])
  expect(shortcodes).toEqual({ price: 2 })
})

test("blocks are their HTML, a saved one its content, and one the server draws a paragraph that names it", () => {
  const { body, blocks, shortcodes } = read(
    `<!-- wp:group --><div><!-- wp:paragraph {"align":"left"} -->
<p>One
two</p>
<!-- /wp:paragraph --></div><!-- /wp:group -->
<!-- wp:acme/form {"title":"Write <us>","_key":"x","data":{"to":"ada","_to":"y"}} /-->
<!-- wp:acme/box --><!-- /wp:acme/box -->
<!-- wp:latest-posts /-->
<!-- wp:block {"ref":20} /-->
<!-- wp:spacer --><div style="height:9px"></div><!-- /wp:spacer --><!-- wp:more --><!--more--><!-- /wp:more -->
<!-- wp:embed {"url":"https://video.example/1"} --><figure><div>
https://video.example/1
</div><figcaption>A film</figcaption></figure><!-- /wp:embed -->`,
  )
  expect(body).toEqual([
    p("One two"),
    p('[acme/form title="Write <us>" to="ada"]'),
    p("[acme/box]"),
    p("[latest-posts]"),
    p("Saved"),
    p(a("https://video.example/1")),
    p("A film"),
  ])
  expect(blocks).toEqual({ "acme/form": 1, "acme/box": 1, "latest-posts": 1 })
  expect(shortcodes).toEqual({})
})

test("a saved block that names itself ends", () => {
  const { body, blocks } = read('<!-- wp:block {"ref":21} /-->')
  expect(body.length).toBeLessThanOrEqual(100)
  expect(blocks.block).toBe(body.length)
})

test("scripts, handlers, unsafe links and form controls are taken out and counted; a frame is a link", () => {
  const { body, dropped } = read(
    `<p onclick="x()">a<script>alert("</p>")</script><a href=" java\nscript:alert(1)">b</a></p><style>p{}</style><iframe src="//maps.example/1"></iframe><input onfocus=x()><img src="data:image/gif;base64,R0" data-src="/lazy.jpg"><img src="javascript:x()"><a href="/shop"><img src="/c.jpg"></a>`,
  )
  expect(body).toEqual([p("ab"), p(a("https://maps.example/1")), p(img("/lazy.jpg"), img("/c.jpg"))])
  expect(dropped).toEqual({
    "event handler": 2,
    script: 1,
    "unsafe link": 1,
    "style sheet": 1,
    "frame, with a link to it in its place": 1,
    "form control": 1,
    "image without an address to load": 1,
    "link around a picture": 1,
  })
})

test("HTML with end tags left out or misplaced keeps its text and its order", () => {
  expect(read("<ul><li>a<li>b</ul><p>x<p>y &nbsp;&#8217;&#146;&eacute;&nope; 1 < 2").body).toEqual([
    ["ul", {}, ["li", {}, "a"], ["li", {}, "b"]],
    p("x"),
    p("y ’’é&nope; 1 < 2"),
  ])
  expect(read("<table><tr><th>a<th>b<tr><td>1<td>2</table></div></b>end").body).toEqual([
    [
      "table",
      {},
      ["thead", {}, ["tr", {}, ["th", {}, "a"], ["th", {}, "b"]]],
      ["tbody", {}, ["tr", {}, ["td", {}, "1"], ["td", {}, "2"]]],
    ],
    p("end"),
  ])
  expect(read(`${"<div>".repeat(5000)}deep${"</div>".repeat(5000)}<p>after</p>`).body).toEqual([p("deep"), p("after")])
})

test("a text of more nodes than a document holds is refused, not cut", () => {
  const source = { where: "", savedBlock: () => undefined, gallery: () => [] }
  const tallies = { shortcodes: new Tally(), blocks: new Tally(), dropped: new Tally() }
  expect(textBlocks("<i>a</i>".repeat(30_000), { ...source, ...tallies })).toEqual({
    problem: "its text has more than 50000 nodes, which is what a document holds",
  })
})

test("a classic text whose newlines are more line breaks than a document holds is refused, not cut", () => {
  const source = { where: "", savedBlock: () => undefined, gallery: () => [] }
  const tallies = { shortcodes: new Tally(), blocks: new Tally(), dropped: new Tally() }
  for (const text of [`<span>A${"\n".repeat(200_010)}B</span>`, "a\n".repeat(1_000_000)])
    expect(textBlocks(text, { ...source, ...tallies })).toEqual({
      problem: "its text has more than 50000 nodes, which is what a document holds",
    })
  const code = "a\n".repeat(60_000)
  expect(read(`<pre>${code}</pre>`).body).toEqual([["pre", {}, ["code", {}, code]]])
})

test("saved blocks and galleries that grow a text without end are refused", () => {
  const tallies = { shortcodes: new Tally(), blocks: new Tally(), dropped: new Tally() }
  const saved = "a".repeat(1_000_000)
  let asked = 0
  const source = {
    where: "",
    savedBlock: () => saved,
    gallery: () => {
      asked++
      return Array.from({ length: 1000 }, () => ({ src: "/a.jpg", alt: "" }))
    },
    ...tallies,
  }
  expect(textBlocks('<!-- wp:block {"ref":1} /-->'.repeat(100), source)).toEqual({
    problem: "its saved blocks hold more than 8 MB",
  })
  expect(textBlocks("[gallery]".repeat(10_000), source)).toEqual({
    problem: "its galleries show more than 50000 pictures",
  })
  expect(asked).toBe(51)
})

test("the lines of a pre, the caption of a table and text beside its rows or items are kept", () => {
  expect(
    read('<!-- wp:verse --><pre class="x">one<br>two<em>\nthree<br/></em>four</pre><!-- /wp:verse -->').body,
  ).toEqual([["pre", {}, ["code", {}, "one\ntwo\nthree\nfour\n"]]])
  const { body } = read(
    "<table><caption>Prices <b>2024</b></caption>loose<tr><td>1</td></tr></table><ul>first<li>second</li></ul>",
  )
  expect(body).toEqual([
    p("Prices ", ["strong", {}, "2024"]),
    p("loose"),
    ["table", {}, ["thead", {}, ["tr", {}, ["th", {}, "1"]]]],
    ["ul", {}, ["li", {}, "first"], ["li", {}, "second"]],
  ])
})

test("a title is its text on one line", () => {
  expect(plainText(" Cats &amp; <em>dogs</em>\n&#8211; a<br>list<script>x</script> ")).toBe("Cats & dogs – a list")
})
