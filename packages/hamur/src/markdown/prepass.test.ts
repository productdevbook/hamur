import { describe, expect, mock, test } from "bun:test"
import { readdirSync } from "node:fs"
import type { MdNode } from "./ast.ts"
import { parseMarkdown, parseMarkdownWith } from "./parse.ts"
import { prepass } from "./prepass.ts"

const CORPUS = `${import.meta.dir}/fixtures/corpus`

const SNIPPETS: Array<[name: string, source: string, ast: MdNode[]]> = [
  [
    "block",
    `::alert{type="info"}\nHello **you**\n::\n`,
    [["alert", { type: "info" }, ["p", {}, "Hello ", ["strong", {}, "you"]]]],
  ],
  [
    "nested block",
    "::card\n:::alert\nInner\n:::\nOuter\n::\n",
    [["card", {}, ["alert", {}, ["p", {}, "Inner"]], ["p", {}, "Outer"]]],
  ],
  [
    "block with no body",
    "::divider\n\nText\n",
    [
      ["divider", {}],
      ["p", {}, "Text"],
    ],
  ],
  [
    "YAML props under attribute props",
    `::alert{type="warn"}\n---\ntype: info\nicon: x\n---\nBody\n::\n`,
    [["alert", { type: "warn", icon: "x" }, ["p", {}, "Body"]]],
  ],
  [
    "named slot",
    "::card\nDefault\n#title\nThe *title*\n::\n",
    [["card", {}, ["p", {}, "Default"], ["template", { slot: "title" }, ["p", {}, "The ", ["em", {}, "title"]]]]],
  ],
  [
    "inline component",
    `Try :badge[New]{color="green"} now\n`,
    [["p", {}, "Try ", ["badge", { color: "green" }, "New"], " now"]],
  ],
  ["inline component with no label", `An :icon{name="x"} here\n`, [["p", {}, "An ", ["icon", { name: "x" }], " here"]]],
  ["inline label is Markdown", ":badge[**bold**]\n", [["p", {}, ["badge", {}, ["strong", {}, "bold"]]]]],
  [
    "span attributes",
    `A [note]{.c #intro data-x="1"} here\n`,
    [["p", {}, "A ", ["span", { class: "c", id: "intro", "data-x": "1" }, "note"], " here"]],
  ],
  [
    "bindings",
    "---\nauthor:\n  name: Ada\nn: 3\n---\nBy {{ $doc.author.name }} ({{ $doc.n }})\n",
    [["p", {}, "By Ada (3)"]],
  ],
  ["Markdoc block", `{% alert type="info" %}\nHi\n{% /alert %}\n`, [["alert", { type: "info" }, ["p", {}, "Hi"]]]],
  [
    "JSON and bare props",
    `:chart{:data='[1,2]' :opts='{"a":true}' big}\n`,
    [["p", {}, ["chart", { data: [1, 2], opts: { a: true }, big: true }]]],
  ],
  ["kebab-case name", "::MyCard\nX\n::\n", [["my-card", {}, ["p", {}, "X"]]]],
  [
    "a block line inside a fence",
    "```text\n::alert\n```\n",
    [["pre", { language: "text" }, ["code", {}, "::alert\n"]]],
  ],
  [
    "forms inside code spans",
    "Use `:badge[x]` and `{{ $doc.a }}`\n",
    [["p", {}, "Use ", ["code", {}, ":badge[x]"], " and ", ["code", {}, "{{ $doc.a }}"]]],
  ],
  ["forms inside indented code", "    ::alert\n    :badge[x]\n", [["pre", {}, ["code", {}, "::alert\n:badge[x]\n"]]]],
  [
    "colons in prose",
    "At 10:30 a::b and :not-closed[ or :smile:\n",
    [["p", {}, "At 10:30 a::b and :not-closed[ or :smile:"]],
  ],
  ["escaped forms", "\\:badge[x] and \\[a]{.b}\n", [["p", {}, ":badge[x] and [a]{.b}"]]],
  [
    "fence meta inside a list item",
    "- item\n\n  ```ts [a.ts] {2}\n  x\n  ```\n",
    [
      [
        "ul",
        {},
        [
          "li",
          {},
          ["p", {}, "item"],
          [
            "pre",
            { language: "ts", filename: "a.ts", highlights: [2], meta: "[a.ts] {2}" },
            ["code", {}, ["span", { class: "line" }, "x"], "\n"],
          ],
        ],
      ],
    ],
  ],
  [
    "references across a component",
    "[a][r]\n\n::box\n[b][r]\n::\n\n[r]: /x\n",
    [
      ["p", {}, ["a", { href: "/x" }, "a"]],
      ["box", {}, ["p", {}, ["a", { href: "/x" }, "b"]]],
    ],
  ],
]

describe("the pre-pass corpus", () => {
  test("has 20 snippets", () => {
    expect(SNIPPETS.length).toBe(20)
  })

  for (const [name, source, ast] of SNIPPETS) {
    test(name, async () => {
      expect((await parseMarkdown(source)).ast).toEqual(["root", {}, ...ast])
    })
  }
})

describe("the CommonMark corpus holds no form", () => {
  for (const file of readdirSync(CORPUS)
    .filter((name) => name.endsWith(".md"))
    .sort()) {
    test(file, async () => {
      const source = await Bun.file(`${CORPUS}/${file}`).text()
      const scanned = prepass(source, {
        trust: "app",
        html: true,
        frontmatter: {},
        parseYaml: (text) => Bun.YAML.parse(text),
      })
      expect(scanned.parts.length).toBe(1)
      expect(typeof scanned.parts[0]).toBe("string")
      expect(scanned.inline).toEqual([])
    })
  }
})

describe("components in the document", () => {
  test("components lists every name used, nested included, sorted, once", async () => {
    const document = await parseMarkdown("::card\n:badge[a] :badge[b]\n:::alert\nx\n:::\n::\n")
    expect(document.components).toEqual(["alert", "badge", "card"])
    expect((await parseMarkdown("[x]{.c}\n")).components).toEqual([])
  })

  test("headings inside components count up to toc.searchDepth component levels; every heading gets an id", async () => {
    const source = "::card\n## In A\n:::panel\n## In B\n::::note\n## In C\n::::\n:::\n::\n"
    const document = await parseMarkdown(source)
    expect(document.headings).toEqual([
      { depth: 2, id: "in-a", text: "In A" },
      { depth: 2, id: "in-b", text: "In B" },
    ])
    expect(JSON.stringify(document.ast)).toContain(`["h2",{"id":"in-c"},"In C"]`)
    expect((await parseMarkdown(source, { toc: { searchDepth: 0 } })).headings).toEqual([])
  })

  test("a slot named default is the default slot", async () => {
    expect((await parseMarkdown("::card\n#title\nT\n#default\nBody\n::\n")).ast).toEqual([
      "root",
      {},
      ["card", {}, ["p", {}, "Body"], ["template", { slot: "title" }, ["p", {}, "T"]]],
    ])
  })

  test("an inline label that starts like a block stays inline content", async () => {
    expect((await parseMarkdown(":step[1. Install] and :step[# Two]\n")).ast).toEqual([
      "root",
      {},
      ["p", {}, ["step", {}, "1. Install"], " and ", ["step", {}, "# Two"]],
    ])
  })

  test("a block with a blank line after its opening line has a body when its closing line follows", async () => {
    expect((await parseMarkdown("::note\n\nBody\n\n::\n")).ast).toEqual(["root", {}, ["note", {}, ["p", {}, "Body"]]])
  })
})

describe("what the pre-pass leaves alone", () => {
  test("a closing line inside a fence in a component body is code", async () => {
    expect((await parseMarkdown("::alert\n```\n::\n```\n::\n")).ast).toEqual([
      "root",
      {},
      ["alert", {}, ["pre", {}, ["code", {}, "::\n"]]],
    ])
  })

  test(":: with no open block stays text", async () => {
    expect((await parseMarkdown("a\n\n::\n")).ast).toEqual(["root", {}, ["p", {}, "a"], ["p", {}, "::"]])
  })

  test("unknown syntax stays text", async () => {
    expect((await parseMarkdown("::alert extra\n\n::a--b\n\n{% if $x %}\n")).ast).toEqual([
      "root",
      {},
      ["p", {}, "::alert extra"],
      ["p", {}, "::a--b"],
      ["p", {}, "{% if $x %}"],
    ])
  })

  test("fence meta inside a blockquote is read", async () => {
    expect((await parseMarkdown("> ```ts {1}\n> a\n> ```\n")).ast).toEqual([
      "root",
      {},
      [
        "blockquote",
        {},
        [
          "pre",
          { language: "ts", highlights: [1], meta: "{1}" },
          ["code", {}, ["span", { class: "line line-highlight" }, "a"], "\n"],
        ],
      ],
    ])
  })

  test("an HTML block is not read under markdown.html", async () => {
    expect((await parseMarkdown("<div>\n:badge[x]\n</div>\n", { html: true })).ast).toEqual([
      "root",
      {},
      ["html", {}, "<div>\n:badge[x]\n</div>\n"],
    ])
  })
})

describe("errors", () => {
  const fails = (source: string, message: string) =>
    expect(parseMarkdown(source, { file: "post.md" })).rejects.toThrow(message)

  test("a block not closed", () =>
    fails(
      "text\n\n::alert\nbody\n",
      "post.md:3: HAMUR_E1322 Markdown: ::alert is not closed; add a line :: after its body",
    ))
  test("a Markdoc block not closed", () =>
    fails(
      "{% alert %}\nbody\n",
      "post.md:1: HAMUR_E1322 Markdown: {% alert %} is not closed; add a line {% /alert %} after its body",
    ))
  test("a closing line with no open block of its colons", () =>
    fails("::card\nx\n:::\n::\n", "post.md:3: HAMUR_E1322 Markdown: ::: closes no component"))
  test("a component named like a Markdown element", async () => {
    await fails(
      "::table\nx\n::\n",
      `post.md:1: HAMUR_E1322 Markdown: ::table: "table" is a Markdown element; give the component another name`,
    )
    await fails(
      "a :em[x]\n",
      `post.md:1: HAMUR_E1322 Markdown: :em: "em" is a Markdown element; give the component another name`,
    )
    await fails(
      "{% template %}\nx\n{% /template %}\n",
      `post.md:1: HAMUR_E1322 Markdown: {% template %}: "template" is a Markdown element; give the component another name`,
    )
  })
  test("bad JSON in a :key attribute", () =>
    fails(`x\n:c{:count="3,"}\n`, `post.md:2: HAMUR_E1322 Markdown: :count="3,": not JSON`))
  test("an unterminated attribute list", async () => {
    await fails(`::alert{type="info"\nx\n::\n`, `post.md:1: HAMUR_E1322 Markdown: {type="info" is not closed by }`)
    await fails(`a :badge{type="info"\n`, `post.md:1: HAMUR_E1322 Markdown: {type="info" is not closed by }`)
  })
  test("YAML props that are not a mapping", () =>
    fails("::alert\n---\n- a\n---\nx\n::\n", "post.md:2: HAMUR_E1323 ::alert props must be a mapping (got array)"))
  test("a slot line outside a block", () =>
    fails("#title\n", "post.md:1: HAMUR_E1322 Markdown: #title is a slot and needs an enclosing component"))
  test("a Markdoc close that does not match", () =>
    fails("{% alert %}\nx\n{% /card %}\n", "post.md:3: HAMUR_E1322 Markdown: {% /card %} closes {% alert %}"))
  test("a reserved character in the source", () =>
    fails("a\n\uFDD0\n", "post.md:2: HAMUR_E1348 U+FDD0 is reserved by Hamur's Markdown pre-pass"))

  test("a binding path the frontmatter lacks renders as nothing and warns once", async () => {
    const warn = mock((_message: string) => {})
    const document = await parseMarkdownWith(
      "app",
      "---\na: 1\n---\nx {{ $doc.autor }}{{ $doc.autor }} {{ $doc.a }}\n",
      { file: "post.md" },
      { remark: [], rehype: [], warn },
    )
    expect(document.ast).toEqual(["root", {}, ["p", {}, "x  1"]])
    expect(warn.mock.calls).toEqual([[`post.md:4: {{ $doc.autor }}: frontmatter has no "autor"`]])
  })
})

describe("review fixes", () => {
  test("CRLF without frontmatter: a fence still hides its forms, and block lines and error lines read as with LF", async () => {
    expect((await parseMarkdown("```text\r\n::alert\r\n:badge[x] {{ $doc.x }}\r\n::\r\n```\r\n")).ast).toEqual([
      "root",
      {},
      ["pre", { language: "text" }, ["code", {}, "::alert\n:badge[x] {{ $doc.x }}\n::\n"]],
    ])
    expect((await parseMarkdown("::alert\r\nx\r\n::\r\n")).ast).toEqual(["root", {}, ["alert", {}, ["p", {}, "x"]]])
    await expect(parseMarkdown("a\r\n\r\n::alert\r\nx\r\n", { file: "post.md" })).rejects.toThrow(
      "post.md:3: HAMUR_E1322 Markdown: ::alert is not closed; add a line :: after its body",
    )
  })

  test("consecutive reference definitions all reach a component body and a label", async () => {
    expect((await parseMarkdown("::box\n[a] [b]\n::\n\n[a]: /a\n[b]: /b\n")).ast).toEqual([
      "root",
      {},
      ["box", {}, ["p", {}, ["a", { href: "/a" }, "a"], " ", ["a", { href: "/b" }, "b"]]],
    ])
    expect((await parseMarkdown(":badge[[b]]\n\n[a]: /a\n[b]: /b\n")).ast).toEqual([
      "root",
      {},
      ["p", {}, ["badge", {}, ["a", { href: "/b" }, "b"]]],
    ])
  })

  test("a line that only looks like a definition is neither carried into a label nor into a segment", async () => {
    const note: MdNode = ["p", {}, "[note]: see below for details"]
    expect((await parseMarkdown(":badge[New]\n\n[note]: see below for details\n")).ast).toEqual([
      "root",
      {},
      ["p", {}, ["badge", {}, "New"]],
      note,
    ])
    expect((await parseMarkdown("::box\nx\n::\n\n[note]: see below for details\n")).ast).toEqual([
      "root",
      {},
      ["box", {}, ["p", {}, "x"]],
      note,
    ])
    expect((await parseMarkdown('::box\n[r]\n::\n\n[r]: /x "T"\n')).ast).toEqual([
      "root",
      {},
      ["box", {}, ["p", {}, ["a", { href: "/x", title: "T" }, "r"]]],
    ])
  })

  test("a label finds its definition in any case, over lines, and none but its own", async () => {
    const { ast } = await parseMarkdown(
      ":badge[[The\n  Name][] [STRASSE] [x]]{a}\n\n[the name]: /one\n[straße]: /two\n[X]: /three\n[x]: /four\n",
    )
    expect(JSON.stringify(ast).match(/"href":"[^"]*"/g)).toEqual(['"href":"/one"', '"href":"/two"', '"href":"/three"'])
  })

  test("a definition too long for the spans that use it is an error with its line", async () => {
    await expect(
      parseMarkdown(`a\n\n[r]: /${"x".repeat(100_000)}\n\n${"[[r]]{.c} ".repeat(100)}\n`, { file: "post.md" }),
    ).rejects.toThrow("post.md:3: HAMUR_E1322 Markdown: the link definition [r]: /xxx")
  })

  test("a list of attributes ends at the first brace outside quotes, on its line", async () => {
    expect((await parseMarkdown(`[a]{x="}" y='}"' } b\n\n[e]{%} }\n`)).ast).toEqual([
      "root",
      {},
      ["p", {}, ["span", { x: "}", y: '}"' }, "a"], " b"],
      ["p", {}, "[e]{%} }"],
    ])
  })

  const scan = (source: string) =>
    prepass(source, { trust: "app", file: "post.md", frontmatter: { a: 1 }, parseYaml: (text) => Bun.YAML.parse(text) })
  const quick = (source: string): void => {
    const started = performance.now()
    scan(source)
    // real clock: backtracking that is not linear is slow, and how slow is the behaviour under test; the bound is far over the run of linear code
    expect(performance.now() - started).toBeLessThan(2000)
  }

  test("hostile input stays linear: unclosed brackets, backtick runs, many bindings, an unclosed Markdoc line, unclosed comments", () => {
    quick("[".repeat(200_000))
    quick(Array.from({ length: 2000 }, (_, i) => "`".repeat(i + 1) + "a").join(""))
    quick(Array.from({ length: 100_000 }, () => "{{ $doc.a }}").join("\n"))
    quick(`{% a${" ".repeat(200_000)}`)
    quick("<!-- ".repeat(100_000))
    quick("::card\n\n".repeat(50_000))
    quick("::card\n---\n::\n".repeat(50_000))
  })

  test("blocks and spans nest at most 64 levels", () => {
    const blocks = Array.from({ length: 65 }, (_, i) => `${":".repeat(i + 2)}x`).join("\n")
    expect(() => scan(`${blocks}\ny\n`)).toThrow(
      "post.md:65: HAMUR_E1322 Markdown: components and spans nest more than 64 levels deep",
    )
    expect(() =>
      scan(
        `${Array.from({ length: 64 }, (_, i) => `${":".repeat(i + 2)}x`).join("\n")}\ny\n${Array.from({ length: 64 }, (_, i) => ":".repeat(65 - i)).join("\n")}\n`,
      ),
    ).not.toThrow()
    expect(() => scan(`${"[".repeat(70)}x${"]{.a}".repeat(70)}\n`)).toThrow(
      "post.md:1: HAMUR_E1322 Markdown: components and spans nest more than 64 levels deep",
    )
  })
})

describe("forms and fences in containers", () => {
  const blocks = async (source: string) => (await parseMarkdown(source)).ast.slice(2)

  test("a fence in a quote that opens a list item", async () => {
    const pre: MdNode = ["pre", { language: "text" }, ["code", {}, ":badge[x]\n"]]
    expect(await blocks("1. > ```text\n   > :badge[x]\n   > ```\n\nAfter.\n")).toEqual([
      ["ol", { start: 1 }, ["li", {}, ["blockquote", {}, pre]]],
      ["p", {}, "After."],
    ])
    expect(await blocks("> - ```text\n>   :badge[x]\n>   ```\n")).toEqual([
      ["blockquote", {}, ["ul", {}, ["li", {}, pre]]],
    ])
  })

  test("a fence in indented code of a list item, or after an empty item, is text", async () => {
    expect(await blocks("-     > ```sh a\n")).toEqual([
      ["ul", {}, ["li", {}, ["pre", {}, ["code", {}, "> ```sh a\n"]]]],
    ])
    expect(await blocks("- \n\n    ```sh a\n")).toEqual([
      ["ul", {}, ["li", {}]],
      ["pre", {}, ["code", {}, "```sh a\n"]],
    ])
  })

  test("a label wrapped in a quote has no > of the quote", async () => {
    expect(await blocks('> a :badge[b\n> c]{x="1"} d\n')).toEqual([
      ["blockquote", {}, ["p", {}, "a ", ["badge", { x: "1" }, "b\nc"], " d"]],
    ])
  })

  test("a label that starts with a hard break", async () => {
    expect(await blocks(":badge[\\\nb]\n")).toEqual([["p", {}, ["badge", {}, ["br", {}], "b"]]])
  })

  test("a form below a table keeps its \\|, a second table's does not", async () => {
    const form = ':badge{p="a\\|b"}'
    const below = await blocks(`| a |\n|---|\n| b |\n# Next\n${form}\n`)
    expect(below.at(-1)).toEqual(["p", {}, ["badge", { p: "a\\|b" }]])
    const tables = await blocks(`| a |\n|---|\n| b |\n# Next\n| c |\n|---|\n| ${form} |\n`)
    expect(JSON.stringify(tables.at(-1))).toContain('["badge",{"p":"a|b"}]')
  })

  test("a table ends at a quote and where its own quote or list item ends", async () => {
    const form = ':badge{p="a\\|b"}'
    for (const source of [
      `| a |\n|---|\n| b |\n> ${form}\n`,
      `> | a |\n> |---|\n> | b |\n${form}\n`,
      `- | a |\n  |---|\n  | b |\n${form}\n`,
    ])
      expect(JSON.stringify(await blocks(source)), source).toContain(JSON.stringify(["badge", { p: "a\\|b" }]))
    for (const source of [
      `> | a |\n> |---|\n> | ${form} |\n`,
      `- | a |\n  |---|\n  | ${form} |\n`,
      `> | a |\n> |---|\n> | b |\n| c |\n|---|\n| ${form} |\n`,
      `| a | b |\n|---|---|\n\`\`\`x\`\`\` | ${form} |\n`,
    ])
      expect(JSON.stringify(await blocks(source)), source).toContain('["badge",{"p":"a|b"}]')
  })

  test("an escaped | in a form of a table cell is a |", async () => {
    expect(await blocks('| a |\n|---|\n| :badge[x\\|y]{p="1\\|2"} |\n')).toEqual([
      [
        "table",
        {},
        ["thead", {}, ["tr", {}, ["th", {}, "a"]]],
        ["tbody", {}, ["tr", {}, ["td", {}, ["badge", { p: "1|2" }, "x|y"]]]],
      ],
    ])
  })
})
