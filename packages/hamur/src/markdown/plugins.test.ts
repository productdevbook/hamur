import { describe, expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import type { MdRoot } from "./ast.ts"
import { parseMarkdownWith } from "./parse.ts"
import {
  fromHast,
  fromMdast,
  toHast,
  toMdast,
  type MarkdownPlugin,
  type MarkdownPlugins,
  type UnistNode,
} from "./plugins.ts"
import { renderMarkdownAst } from "./render.ts"

const FIXTURES = `${import.meta.dir}/fixtures`
const CORPUS = `${FIXTURES}/corpus`

const visit = (node: UnistNode, each: (node: UnistNode) => void): void => {
  each(node)
  for (const child of node.children ?? []) visit(child, each)
}

const plugin = (
  specifier: string,
  attacher: (this: unknown, ...settings: any[]) => unknown,
  ...settings: unknown[]
): MarkdownPlugin => ({ specifier, attacher, settings })

function plugins(
  given: { remark?: MarkdownPlugin[]; rehype?: MarkdownPlugin[] },
  warnings: string[] = [],
): MarkdownPlugins {
  return { remark: given.remark ?? [], rehype: given.rehype ?? [], warn: (message) => warnings.push(message) }
}

const parse = (source: string, given: { remark?: MarkdownPlugin[]; rehype?: MarkdownPlugin[] }, warnings?: string[]) =>
  parseMarkdownWith("app", source, { file: "post.md" }, plugins(given, warnings))

describe("the mdast and hast views convert back to the same Markdown AST", () => {
  const files = [
    ...readdirSync(CORPUS)
      .filter((file) => file.endsWith(".md"))
      .sort()
      .map((file) => `corpus/${file}`),
    "post.md",
  ]
  for (const file of files) {
    test(file, async () => {
      const { ast } = await parseMarkdownWith(
        "app",
        await Bun.file(`${FIXTURES}/${file}`).text(),
        { html: true, wikiLinks: true, headingLinks: "prepend", externalLinks: {}, highlight: false },
        undefined,
      )
      expect(fromMdast(toMdast(ast))).toEqual(ast)
      expect(fromHast(toHast(ast))).toEqual(ast)
    })
  }

  test("nodes the parser does not give yet: span, component, template, math, u, a header-only table", () => {
    const ast: MdRoot = [
      "root",
      {},
      [
        "p",
        {},
        ["span", { class: "big", id: "s" }, "x"],
        " ",
        ["badge", { count: 3, open: true, tone: "info" }, "new"],
        ["u", {}, "under"],
        ["math", {}, "x^2"],
      ],
      [
        "callout",
        { type: "tip", lines: [1, 2] },
        ["p", {}, "inside"],
        ["template", { slot: "footer" }, ["p", {}, "foot"]],
      ],
      ["table", {}, ["thead", {}, ["tr", {}, ["th", { align: "center" }, "a"], ["th", {}, "b"]]]],
      [
        "ul",
        {},
        ["li", { checked: false }, "todo ", ["em", {}, "now"], ["ul", {}, ["li", {}, "child"]]],
        ["li", {}, ["p", {}, "loose"]],
      ],
      ["pre", { filename: "x.ts", meta: "[x.ts]" }, ["code", {}, "let a;\n"]],
      [
        "p",
        {},
        ["img", { src: "/a.png", alt: "A", title: "T" }],
        ["code", {}, "c"],
        ["br", {}],
        ["a", { href: "/b", "data-kind": "doc", "aria-label": "B" }, "b"],
      ],
    ]
    expect(fromMdast(toMdast(ast))).toEqual(ast)
    expect(fromHast(toHast(ast))).toEqual(ast)
  })

  test("the views have the documented shapes", () => {
    const ast: MdRoot = [
      "root",
      {},
      ["h2", { id: "a" }, "A"],
      ["ol", { start: 3 }, ["li", { checked: true }, "x"]],
      ["pre", { language: "ts", meta: "{1}", highlights: [1] }, ["code", {}, "1"]],
      ["p", {}, ["span", { class: "s" }, "y"]],
    ]
    expect(toMdast(ast).children).toEqual([
      { type: "heading", depth: 2, children: [{ type: "text", value: "A" }], data: { hProperties: { id: "a" } } },
      {
        type: "list",
        ordered: true,
        start: 3,
        spread: false,
        children: [
          {
            type: "listItem",
            spread: false,
            checked: true,
            children: [{ type: "paragraph", children: [{ type: "text", value: "x" }] }],
          },
        ],
      },
      { type: "code", lang: "ts", meta: "{1}", value: "1" },
      {
        type: "paragraph",
        children: [
          { type: "textDirective", name: "span", attributes: { class: "s" }, children: [{ type: "text", value: "y" }] },
        ],
      },
    ])
    expect(toHast(ast).children!.slice(0, 1)).toEqual([
      { type: "element", tagName: "h2", properties: { id: "a" }, children: [{ type: "text", value: "A" }] },
    ])
    expect(toHast(ast).children![2]).toEqual({
      type: "element",
      tagName: "pre",
      properties: {},
      children: [
        {
          type: "element",
          tagName: "code",
          properties: { className: ["language-ts"] },
          children: [{ type: "text", value: "1" }],
          data: { meta: "{1}" },
        },
      ],
    })
  })
})

describe("running plugins", () => {
  const upper = plugin(
    "remark-upper",
    () => (tree: UnistNode) => visit(tree, (node) => node.type === "text" && (node.value = node.value!.toUpperCase())),
  )
  const h2Class = plugin(
    "rehype-h2-class",
    (options) => async (tree: UnistNode) => {
      await Promise.resolve()
      visit(tree, (node) => {
        if (node.tagName === "h2")
          node.properties = { ...(node.properties as object), className: [(options as { name: string }).name] }
      })
    },
    { name: "section" },
  )

  test("an attacher is called with every parameter of its entry, in order", async () => {
    const calls: unknown[][] = []
    const two = plugin("remark-two", (...settings) => (calls.push(settings), undefined), "first", { second: true })
    await parse("# T\n", { remark: [two] })
    expect(calls).toEqual([["first", { second: true }]])
  })

  test("a remark plugin changes the text and a rehype plugin adds a class to every h2; ids and headings follow", async () => {
    const document = await parse("# Title\n\n## Part one\n\nSome *text*.\n", { remark: [upper], rehype: [h2Class] })
    expect(document.ast).toEqual([
      "root",
      {},
      ["h1", { id: "title" }, "TITLE"],
      ["h2", { id: "part-one", class: "section" }, "PART ONE"],
      ["p", {}, "SOME ", ["em", {}, "TEXT"], "."],
    ])
    expect(document.headings).toEqual([
      { depth: 1, id: "title", text: "TITLE" },
      { depth: 2, id: "part-one", text: "PART ONE" },
    ])
    expect(document.title).toBe("TITLE")
    expect(renderMarkdownAst(document.ast)).toBe(
      '<h1 id="title">TITLE</h1><h2 id="part-one" class="section">PART ONE</h2><p>SOME <em>TEXT</em>.</p>',
    )
  })

  test("a returned tree replaces the given one, and a transformer with a third parameter is done when it calls next", async () => {
    const replace = plugin("remark-replace", () => () => ({
      type: "root",
      children: [{ type: "paragraph", children: [{ type: "text", value: "new" }] }],
    }))
    const callback = plugin(
      "rehype-next",
      () => (tree: UnistNode, _file: unknown, next: (error: unknown, tree?: UnistNode) => void) => {
        setTimeout(
          () =>
            next(null, {
              ...tree,
              children: [...tree.children!, { type: "element", tagName: "hr", properties: {}, children: [] }],
            }),
          1,
        )
      },
    )
    expect((await parse("old\n", { remark: [replace], rehype: [callback] })).ast).toEqual([
      "root",
      {},
      ["p", {}, "new"],
      ["hr", {}],
    ])
    const failing = plugin(
      "rehype-next-error",
      () => (_tree: unknown, _file: unknown, next: (error: unknown) => void) => next(new Error("boom")),
    )
    await expect(parse("x\n", { rehype: [failing] })).rejects.toThrow(
      'post.md: rehype plugin "rehype-next-error" failed: boom',
    )
  })

  test("a plugin that leaves a node the Markdown AST has no form for fails, naming it", async () => {
    const footnote = plugin(
      "remark-footnotes",
      () => (tree: UnistNode) => void tree.children!.push({ type: "footnoteReference", identifier: "1" }),
    )
    await expect(parse("x\n", { remark: [footnote] })).rejects.toThrow(
      'post.md: HAMUR_E1321 remark plugin "remark-footnotes" left a "footnoteReference" node, which the Markdown AST has no form for',
    )
    const comment = plugin(
      "rehype-comment",
      () => (tree: UnistNode) => void tree.children!.push({ type: "comment", value: "c" }),
    )
    await expect(parse("x\n", { rehype: [comment] })).rejects.toThrow(
      'post.md: HAMUR_E1321 rehype plugin "rehype-comment" left a "comment" node, which the Markdown AST has no form for',
    )
  })

  test("a plugin that reads the unified processor fails with the processor message, unwrapped", async () => {
    const data = plugin("remark-gfm", function (this: unknown) {
      ;(this as { data(key: string): unknown }).data("micromarkExtensions")
    })
    await expect(parse("x\n", { remark: [data] })).rejects.toThrow(
      new Error('post.md: remark plugin "remark-gfm" needs a unified processor, which Hamur does not provide'),
    )
    const parser = plugin("rehype-parser", function (this: unknown) {
      return "parser" in (this as object) ? undefined : () => {}
    })
    await expect(parse("x\n", { rehype: [parser] })).rejects.toThrow(
      new Error('post.md: rehype plugin "rehype-parser" needs a unified processor, which Hamur does not provide'),
    )
  })

  test("a plugin that throws fails naming the file and the plugin", async () => {
    const throwing = plugin("remark-throws", () => () => {
      throw new Error("bad tree")
    })
    await expect(parse("x\n", { remark: [throwing] })).rejects.toThrow(
      new Error('post.md: remark plugin "remark-throws" failed: bad tree'),
    )
  })

  test("file has path, value, data and history; message records and warns, fail stops the parse", async () => {
    const seen: unknown[] = []
    const warnings: string[] = []
    const remark = plugin(
      "remark-file",
      () =>
        (
          _tree: unknown,
          file: {
            path: string
            value: string
            data: Record<string, unknown>
            history: string[]
            message(reason: string): unknown
            messages: unknown[]
          },
        ) => {
          file.data.seen = true
          file.message("check this")
          seen.push(file.path, file.value, file.history, file.messages)
        },
    )
    const rehype = plugin(
      "rehype-file",
      () => (_tree: unknown, file: { data: Record<string, unknown> }) => void seen.push(file.data.seen),
    )
    await parse("x\n", { remark: [remark], rehype: [rehype] }, warnings)
    expect(seen).toEqual([
      "post.md",
      "x\n",
      ["post.md"],
      [{ reason: "check this", message: "check this", file: "post.md" }],
      true,
    ])
    expect(warnings).toEqual(["post.md: check this"])
    const fail = plugin(
      "remark-fail",
      () => (_tree: unknown, file: { fail(reason: string): never }) => file.fail("not allowed here"),
    )
    await expect(parse("x\n", { remark: [fail] })).rejects.toThrow(new Error("post.md: not allowed here"))
  })

  test("a rehype plugin's onclick, script element and raw node are filtered at render as the parser's own output is", async () => {
    const unsafe = plugin("rehype-unsafe", () => (tree: UnistNode) => {
      visit(tree, (node) => {
        if (node.tagName === "p")
          node.properties = { onclick: "alert(1)", onClick: "alert(2)", style: "color:red", className: ["ok"] }
        if (node.tagName === "a") node.properties = { href: "javascript:alert(3)" }
      })
      tree.children!.push(
        { type: "element", tagName: "script", properties: {}, children: [{ type: "text", value: "alert(4)" }] },
        { type: "raw", value: "<img src=x onerror=alert(5)>" },
      )
    })
    const { ast } = await parse("Hi [x](/y)\n", { rehype: [unsafe] })
    expect(renderMarkdownAst(ast)).toBe('<p class="ok">Hi <a href="#">x</a></p>alert(4)')
  })

  test("without plugins parseMarkdown's AST is unchanged", async () => {
    const source = await Bun.file(`${FIXTURES}/post.md`).text()
    expect((await parseMarkdownWith("app", source, { wikiLinks: true }, plugins({}))).ast).toEqual(
      (await parseMarkdownWith("app", source, { wikiLinks: true }, undefined)).ast,
    )
  })
})
