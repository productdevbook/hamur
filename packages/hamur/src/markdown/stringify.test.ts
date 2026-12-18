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
