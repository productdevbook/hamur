import { expect, test } from "bun:test"
import { Glob } from "bun"
import { relative } from "node:path"
import type { MdRoot } from "./ast.ts"
import { parseMarkdown } from "./parse.ts"
import { stringifyMarkdown } from "./stringify.ts"

const root = `${import.meta.dir}/../../../..`
const options = { html: true, wikiLinks: true }

const files = [
  ...new Glob("**/*.md").scanSync({ cwd: `${import.meta.dir}/fixtures`, absolute: true }),
  ...new Glob("**/*.md").scanSync({ cwd: `${root}/apps/web/content`, absolute: true }),
].sort()

for (const path of files) {
  test(`round trip: ${relative(root, path)}`, async () => {
    const first = await parseMarkdown(await Bun.file(path).text(), options)
    const text = stringifyMarkdown(first.ast, { frontmatter: first.frontmatter })
    const second = await parseMarkdown(text, options)
    expect(second.ast).toEqual(first.ast)
    expect(second.frontmatter).toEqual(first.frontmatter)
    expect(stringifyMarkdown(second.ast, { frontmatter: second.frontmatter })).toBe(text)
  })
}

const write = (nodes: unknown[]): string => stringifyMarkdown(["root", {}, ...nodes] as MdRoot)
const read = async (text: string): Promise<MdRoot> => (await parseMarkdown(text, options)).ast

test("headings are ATX, bullets are -, ordered lists count from start, rules are ---", () => {
  expect(
    write([
      ["h1", { id: "a" }, "A"],
      ["h3", { id: "b" }, "B"],
      ["ul", {}, ["li", {}, "x"], ["li", {}, "y"]],
      ["ol", { start: 4 }, ["li", {}, "p"], ["li", {}, "q"]],
      ["hr", {}],
    ]),
  ).toBe("# A\n\n### B\n\n- x\n- y\n\n4. p\n5. q\n\n---\n")
})

test("two lists of one kind in a row change marker so they stay two lists", async () => {
  const ast: unknown[] = [
    ["ul", {}, ["li", {}, "a"]],
    ["ul", {}, ["li", {}, "b"]],
    ["ol", { start: 1 }, ["li", {}, "c"]],
    ["ol", { start: 1 }, ["li", {}, "d"]],
  ]
  const text = write(ast)
  expect(text).toBe("- a\n\n* b\n\n1. c\n\n1) d\n")
  expect((await read(text)).length).toBe(2 + ast.length)
})

test("emphasis is *, strong is **, and one inside the other at the edge stays distinguishable", async () => {
  expect(write([["p", {}, ["em", {}, "a"], " ", ["strong", {}, "b"]]])).toBe("*a* **b**\n")
  for (const inner of [
    ["em", {}, ["strong", {}, "x"]],
    ["strong", {}, ["em", {}, "x"]],
    ["strong", {}, "a ", ["em", {}, "b"], " c"],
  ]) {
    const ast: MdRoot = ["root", {}, ["p", {}, inner as never]]
    expect(await read(stringifyMarkdown(ast))).toEqual(ast)
  }
  const adjacent: MdRoot = ["root", {}, ["p", {}, ["em", {}, "a"], ["em", {}, "b"]]]
  expect(await read(stringifyMarkdown(adjacent))).toEqual(adjacent)
})

test("code is fenced with three backticks, more when the code holds a run of three, and keeps its info", () => {
  const code = (text: string, props = {}): unknown[] => [["pre", props, ["code", {}, text]]]
  expect(write(code("a\n", { language: "ts" }))).toBe("```ts\na\n```\n")
  expect(write(code("```\nx\n```\n"))).toBe("````\n```\nx\n```\n````\n")
  expect(write(code("b\n", { language: "js", meta: "[app.js] {1,3-4}" }))).toBe("```js [app.js] {1,3-4}\nb\n```\n")
  expect(write([["pre", {}, ["code", {}]]])).toBe("```\n```\n")
})

test("inline code takes a longer fence than its longest run of backticks", () => {
  expect(write([["p", {}, ["code", {}, "a `b` c"], " ", ["code", {}, "`x"]]])).toBe("``a `b` c`` `` `x ``\n")
})

test("a reference link is written inline, with its title", () => {
  expect(
    write([["p", {}, ["a", { href: "/x", title: 'a "q"' }, "see"], " ", ["img", { src: "/i.png", alt: "pic" }]]]),
  ).toBe('[see](/x "a \\"q\\"") ![pic](/i.png)\n')
})

test("autolinks are written as autolinks", () => {
  expect(
    write([
      [
        "p",
        {},
        ["a", { href: "https://x.dev/a" }, "https://x.dev/a"],
        " ",
        ["a", { href: "mailto:a@b.co" }, "a@b.co"],
        " ",
        ["a", { href: "http://www.x.dev" }, "www.x.dev"],
      ],
    ]),
  ).toBe("<https://x.dev/a> <a@b.co> www.x.dev\n")
})

test("a www. link stays bare where nothing touches it, and a URL in a link's text has no character reference", async () => {
  const www = ["a", { href: "http://www.x.dev" }, "www.x.dev"]
  const linked = "[www.x.dev](http://www.x.dev)"
  for (const [nodes, text] of [
    [["see ", www, ", ok"], "see www.x.dev, ok"],
    [["(", www, ") ok"], "(www.x.dev) ok"],
    [["see ", www, "."], "see www.x.dev."],
    [["see ", www, "/a"], `see ${linked}/a`],
    [["a:", www, " b"], `a:${linked} b`],
    [["see ", www, ["em", {}, "b"]], `see ${linked}*b*`],
    [[["strong", {}, www], " b"], `**${linked}** b`],
    [[["badge", {}, www], " b"], `:badge[${linked}] b`],
    [[["a", { href: "/h" }, "https://x.dev and www.x.dev"], " b"], "[https://x.dev and www.x.dev](/h) b"],
    [[["a", { href: "/h" }, ["em", {}, "www.x.dev"]], " b"], "[*www.x.dev*](/h) b"],
  ] as Array<[unknown[], string]>) {
    expect(write([["p", {}, ...nodes]])).toBe(`${text}\n`)
    await roundTrips(["root", {}, ["p", {}, ...nodes], ["p", {}, "After."]] as unknown as MdRoot)
  }
})

test("text and links beside each other, and an emphasis that touches a letter, stay what they are", async () => {
  const www = ["a", { href: "http://www.x.dev" }, "www.x.dev"]
  const url = ["a", { href: "https://x.dev/a" }, "https://x.dev/a"]
  for (const nodes of [
    ["!", ["a", { href: "/x" }, "a"]],
    ["!", ["span", { class: "c" }, "a"]],
    [["strong", {}, ["em", {}, "un"], "believable"]],
    [["strong", {}, "un", ["em", {}, "believ"], "able"]],
    ["a", ["em", {}, "b"], "c"],
    ["a", ["strong", {}, ["em", {}, "b"], " c"], "d"],
    [["strong", {}, www], " b"],
    [["strong", {}, url], " b"],
    ["a", ["strong", {}, url], " b"],
    [["del", {}, www], " b"],
    [["a", { href: "mailto:a_b@x.dev" }, "a_b@x.dev"], " b"],
  ])
    await roundTrips(["root", {}, ["p", {}, ...nodes], ["p", {}, "After."]] as unknown as MdRoot)
})

test("an emphasis that a letter touches reads back, whatever it starts or ends with", async () => {
  const url = ["a", { href: "https://x.dev/a" }, "https://x.dev/a"]
  expect(write([["p", {}, ["strong", {}, url], "de"]])).toBe("**https://x.dev/a**&#100;e\n")
  for (const inner of [
    [url],
    [["a", { href: "http://www.x.dev" }, "www.x.dev"]],
    [["a", { href: "mailto:john_van_dyke@x.dev" }, "john_van_dyke@x.dev"]],
    ["see ", url],
    [["a", { href: "/x" }, "a"]],
    ["(a)."],
  ])
    for (const tag of ["strong", "em", "del"])
      for (const [before, after] of [
        ["", "de"],
        ["a ", "s b"],
        ["a", " b"],
        ["a", "b"],
        ["\u00e9", "\u00fc"],
      ] as const) {
        const nodes = [before, [tag, {}, ...inner], after].filter((node) => node !== "")
        await roundTrips(["root", {}, ["p", {}, ...nodes], ["p", {}, "After."]] as unknown as MdRoot)
      }
})

test("a hard break is a backslash at the end of the line", () => {
  expect(write([["p", {}, "a", ["br", {}], "b"]])).toBe("a\\\nb\n")
})

test("a raw html node is written as it is", () => {
  expect(
    write([
      ["html", {}, '<div class="x">\n  <b>y</b>\n</div>\n'],
      ["p", {}, "after"],
    ]),
  ).toBe('<div class="x">\n  <b>y</b>\n</div>\n\nafter\n')
})

test("characters that would start syntax are escaped and read back as text", async () => {
  const lines = [
    "*a* _b_ `c` [d] <e> ~f~ \\g",
    "# h",
    "- i",
    "1. j",
    "> k",
    "---",
    "===",
    "```",
    "[^1]: l",
    "&copy; &#65; & m",
    "{{ $doc.x }}",
    ":badge[n] :o{p}",
    "::q",
    "https://r.dev www.s.dev t@u.dev",
    "snake_case_word",
    "{% v %}",
  ]
  const ast: MdRoot = ["root", {}, ["p", {}, lines.join("\n")]]
  const text = stringifyMarkdown(ast)
  const back = await read(text)
  expect(back).toEqual(ast)
  expect(text).toContain("\\*a\\* \\_b\\_")
  expect(text).toContain("snake_case_word")
  expect(text).toContain("\\# h")
})

test("a table cell escapes |, and alignment is written", async () => {
  const ast: MdRoot = [
    "root",
    {},
    [
      "table",
      {},
      [
        "thead",
        {},
        [
          "tr",
          {},
          ["th", { align: "left" }, "a|b"],
          ["th", { align: "center" }, "c"],
          ["th", { align: "right" }, "d"],
          ["th", {}, "e"],
        ],
      ],
      [
        "tbody",
        {},
        [
          "tr",
          {},
          ["td", { align: "left" }, ["code", {}, "x|y"]],
          ["td", { align: "center" }],
          ["td", { align: "right" }, "*"],
          ["td", {}, "_"],
        ],
      ],
    ],
  ]
  const text = stringifyMarkdown(ast)
  expect(text).toBe("| a\\|b | c | d | e |\n| :--- | :---: | ---: | --- |\n| `x\\|y` |  | \\* | \\_ |\n")
  expect(await read(text)).toEqual(ast)
})

test("task and loose lists keep their shape", async () => {
  const ast: MdRoot = [
    "root",
    {},
    ["ul", {}, ["li", { checked: true }, "done"], ["li", { checked: false }, "todo", ["ul", {}, ["li", {}, "sub"]]]],
    ["ul", {}, ["li", {}, ["p", {}, "one"], ["p", {}, "more"]], ["li", {}, ["p", {}, "two"]]],
  ]
  const text = stringifyMarkdown(ast)
  expect(text).toBe("- [x] done\n- [ ] todo\n  - sub\n\n* one\n\n  more\n\n* two\n")
  expect(await read(text)).toEqual(ast)
})

test("a component writes its props of each JSON type, in blocks, slots and inline", async () => {
  const props = {
    text: "a b",
    flag: true,
    off: false,
    count: 3,
    none: null,
    list: ["x", 1, { k: "v" }],
    map: { n: [1] },
    quote: 'say "hi"\nthere',
    tick: "it's",
  }
  const ast: MdRoot = [
    "root",
    {},
    [
      "card",
      props,
      ["p", {}, "body ", ["badge", { color: "green" }, "New"], " and ", ["note", {}], "."],
      ["template", { slot: "title" }, ["p", {}, "T"]],
    ],
    ["divider", {}],
    ["p", {}, "after"],
    ["outer", {}, ["hr", {}], ["inner", { a: "1" }, ["p", {}, "deep"]]],
    ["p", {}, ["span", { class: "note", id: "intro" }, "text"], ["badge", {}, "x"], "{braces}"],
  ]
  const text = stringifyMarkdown(ast)
  expect(text).toContain(':badge[New]{color="green"}')
  expect(text).toContain(":note{}")
  expect(text).toContain("\n#title\nT\n")
  expect(text).toContain("\n::divider\n")
  expect(text).toContain('::outer\n***\n\n:::inner{a="1"}\ndeep\n:::\n::')
  expect(await read(text)).toEqual(ast)
})

test("frontmatter is a YAML block first, and reads back", async () => {
  const frontmatter = {
    title: "A: b",
    n: 3,
    yes: true,
    no: "no",
    nothing: null,
    tags: ["a", "b c", ["d"]],
    nested: { x: 1, list: [{ a: 1, b: [2] }], empty: [], map: {} },
    text: "line\nbreak",
    "odd key": "2024-01-01",
  }
  const text = stringifyMarkdown(["root", {}, ["p", {}, "Hi"]], { frontmatter })
  expect(text.startsWith('---\ntitle: "A: b"\n"n": 3\n')).toBe(true)
  const back = await parseMarkdown(text)
  expect(back.frontmatter).toEqual(frontmatter)
  expect(back.ast).toEqual(["root", {}, ["p", {}, "Hi"]])
  expect(stringifyMarkdown(["root", {}], { frontmatter: {} })).toBe("")
})

test("a node of a type the AST does not have throws with its place", () => {
  expect(() => stringifyMarkdown(["root", {}, "a", "b", "c", ["Nope", {}]])).toThrow(
    'stringifyMarkdown: unknown node type "Nope" at children[3]',
  )
  expect(() => stringifyMarkdown(["root", {}, ["p", {}, "a", ["u", {}, "b"]]])).toThrow(
    'stringifyMarkdown: unknown node type "u" at children[0].children[1]',
  )
  expect(() => stringifyMarkdown(["root", {}, 7 as never])).toThrow('unknown node type "number" at children[0]')
})

test("a prop that has no attribute form throws", () => {
  expect(() => stringifyMarkdown(["root", {}, ["card", { "a.b": "x" }]])).toThrow(
    'stringifyMarkdown: prop "a.b" of "card" cannot be written as an attribute',
  )
})

const roundTrips = async (ast: MdRoot, frontmatter?: Record<string, unknown>): Promise<void> => {
  const parsed = await parseMarkdown(stringifyMarkdown(ast, { frontmatter }), options)
  expect(parsed.ast).toEqual(ast)
  expect(parsed.frontmatter).toEqual(frontmatter ?? {})
}

test("a rule first in a document without frontmatter is *** so it is not read as frontmatter", async () => {
  expect(write([["hr", {}]])).toBe("***\n")
  await roundTrips(["root", {}, ["hr", {}]])
  await roundTrips(["root", {}, ["hr", {}], ["p", {}, "x"], ["hr", {}], ["p", {}, "y"]])
  await roundTrips(["root", {}, ["hr", {}], ["hr", {}]])
  await roundTrips(["root", {}, ["hr", {}], ["p", {}, "x"]], { title: "T" })
  await roundTrips(["root", {}, ["hr", {}], ["p", {}, "x"]], {})
})

test("adjacent strong runs use different marks so they stay two runs", async () => {
  expect(write([["p", {}, ["strong", {}, "a"], ["strong", {}, "b"]]])).toBe("**a**__b__\n")
  await roundTrips(["root", {}, ["p", {}, ["strong", {}, "a"], ["strong", {}, "b"]]])
  await roundTrips(["root", {}, ["p", {}, ["strong", {}, "a"], ["strong", {}, "b"], ["strong", {}, "c"]]])
  await roundTrips(["root", {}, ["p", {}, ["strong", {}, "a"], ["em", {}, "b"], ["strong", {}, "c"]]])
})

test("spaces at the start of a line are character references so they cannot expose block syntax", async () => {
  expect(write([["p", {}, "  # h"]])).toBe("&#32; # h\n")
  for (const text of ["  # h", "  - x", "   > q", "    code", "\t- x", "  1. x", "a\n  # h", "a\n  - x", " x"]) {
    await roundTrips(["root", {}, ["p", {}, text]])
  }
  await roundTrips(["root", {}, ["p", {}, ["em", {}, "a"], "\n  # h"]])
  await roundTrips(["root", {}, ["p", {}, "a", ["br", {}], "  # h"]])
})

test("a pipe in a paragraph is escaped so two lines cannot form a table", async () => {
  expect(write([["p", {}, "a|b\n---|---"]])).toBe("a\\|b\n---\\|---\n")
  await roundTrips(["root", {}, ["p", {}, "a|b\n---|---"]])
  await roundTrips(["root", {}, ["p", {}, "| a | b |\n| - | - |"]])
  await roundTrips(["root", {}, ["p", {}, "x ", ["code", {}, "a|b"], " | y"]])
  await roundTrips(["root", {}, ["p", {}, ["a", { href: "/p|q" }, "l|r"]]])
})

test("pipes in table cells are escaped once", async () => {
  const cell = (tag: string, ...children: unknown[]): unknown => [tag, {}, ...children]
  const ast = [
    "root",
    {},
    [
      "table",
      {},
      ["thead", {}, ["tr", {}, cell("th", "a|b"), cell("th", ["code", {}, "c|d"])]],
      [
        "tbody",
        {},
        ["tr", {}, cell("td", "e|f"), cell("td", ["code", {}, "g|h"])],
        ["tr", {}, cell("td", ["badge", { p: "1|2" }, "x|y"]), cell("td", ["span", { p: "|" }, "|"])],
      ],
    ],
  ] as MdRoot
  await roundTrips(ast)
})

test("unwritten: text writes a u as its children and a math as its source, escaped as text; without it both throw", () => {
  const ast: MdRoot = [
    "root",
    {},
    ["p", {}, "Let ", ["u", {}, ["strong", {}, "x"]], " = ", ["math", {}, "a*b"]],
    ["math", {}, "# c"],
    ["ul", {}, ["li", {}, ["u", {}, "d"]]],
  ]
  expect(stringifyMarkdown(ast, { unwritten: "text" })).toBe("Let **x** = a\\*b\n\n\\# c\n\n- d\n")
  expect(() => stringifyMarkdown(ast)).toThrow('stringifyMarkdown: unknown node type "u" at children[0].children[1]')
  expect(() => stringifyMarkdown(["root", {}, ["p", {}, ["a b", {}]]], { unwritten: "text" })).toThrow(
    'stringifyMarkdown: unknown node type "a b" at children[0].children[0]',
  )
})
