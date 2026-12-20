import { describe, expect, test } from "bun:test"
import { parseMarkdown, stringifyMarkdown } from "hamur/markdown"
import type { MdNode, MdRoot } from "hamur/markdown"
import { CrdtDocument } from "hamur/markdown/internal"
import { bodyOf, bodyView, documentFrom, isSameBody } from "../src/shared-body.ts"
import {
  astOf,
  change,
  changeTable,
  holderOf,
  indent,
  insert,
  insertNodes,
  join,
  move,
  newTable,
  outdent,
  paragraph,
  remove,
  retag,
  rootOf,
  split,
  textsOf,
  toggleList,
  toggleQuote,
  treeOf,
  writeChange,
  type Block,
  type Change,
  type Keys,
} from "./document.ts"

const known = new Map([["callout", ["title", "type"]]])
const open = (...nodes: MdNode[]) => rootOf(["root", {}, ...nodes] as MdRoot, known)
const textId = (root: Block, text: string) => textsOf(root).find((one) => one.inline!.join("") === text)!.id
const nodes = (root: Block) => astOf(root).slice(2)
const p = (...children: MdNode[]): MdNode => ["p", {}, ...children]
const li = (...children: MdNode[]): MdNode => ["li", {}, ...children]
const ul = (...items: MdNode[]): MdNode => ["ul", {}, ...items]

test("the block that holds a place of the AST, in which an empty text has no node, and the place in that block", () => {
  const opened = open(p("a"), ul(li("b", ["callout", { type: "tip" }], "c", ul(li(p("d"))))), ["callout", {}, p("e")])
  const root = { ...opened, blocks: [paragraph(), ...opened.blocks!] }
  const [, a, list, callout] = root.blocks
  const at = (...path: Array<string | number>) => holderOf(root, path)
  expect(at()).toEqual({ id: root.id, path: [] })
  expect(at("children", 0, "props", "id")).toEqual({ id: a!.id, path: ["props", "id"] })
  const item = ["children", 1, "children", 0] as const
  expect(at(...item, "children", 1, "props", "type")).toEqual({
    id: list!.blocks![0]!.blocks![0]!.id,
    path: ["children", 1, "props", "type"],
  })
  expect(at(...item, "children", 3, "children", 0, "children", 0)).toEqual({ id: textId(root, "d"), path: [] })
  expect(at("children", 2, "props", "title")).toEqual({ id: callout!.id, path: ["props", "title"] })
})

describe("a document read and written unchanged", () => {
  test("each block of the AST, lists in lists, tasks, slots, an image alone, HTML and a component without a schema", () => {
    const ast: MdRoot = [
      "root",
      {},
      ["h2", { id: "hi" }, "Hi ", ["em", {}, "there"]],
      p("One", ["br", {}], "two ", ["a", { href: "/x" }, "link"]),
      p(["img", { src: "/a.png", alt: "A" }]),
      ["p", { id: "x" }, ["img", { src: "/b.png", alt: "B" }]],
      ["p", { id: "target" }],
      ul(li("a", ul(li("b"))), ["li", { checked: true }, "done"]),
      ["ol", { start: 3 }, li(p("c"), p("d"))],
      ["blockquote", {}, p("quoted")],
      ["pre", { language: "ts", filename: "a.ts" }, ["code", {}, "let a\n"]],
      ["hr", {}],
      [
        "table",
        {},
        ["thead", {}, ["tr", {}, ["th", { align: "left" }, "A"]]],
        ["tbody", {}, ["tr", {}, ["td", {}, "1"]]],
      ],
      ["html", { text: "<b>" }],
      ["callout", { type: "tip" }, p("inside"), ["template", { slot: "title" }, p("named")]],
      ["note", { x: 1 }, p("kept")],
    ]
    expect(astOf(rootOf(ast, known))).toEqual(ast)
  })

  test("what Markdown reads is written to the same Markdown", async () => {
    const source =
      "# Title\n\nText with **bold** and `code`.\n\n- a\n- b\n  - c\n\n1. one\n2. two\n\n> quote\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n"
    const { ast } = await parseMarkdown(source)
    expect(astOf(rootOf(ast, known))).toEqual(ast)
    expect(stringifyMarkdown(astOf(rootOf(ast, known)))).toBe(stringifyMarkdown(ast))
  })

  test("an empty document has one text and no nodes", () => {
    const root = rootOf(undefined, known)
    expect(textsOf(root)).toHaveLength(1)
    expect(astOf(root)).toEqual(["root", {}])
  })
})

describe("Enter", () => {
  test("in a paragraph and at the start of a heading", () => {
    const root = open(p("onetwo"))
    const { root: next, focus } = split(root, textId(root, "onetwo"), 3, 3)
    expect(nodes(next)).toEqual([p("one"), p("two")])
    expect(focus).toEqual({ id: textId(next, "two"), at: 0 })
    const heading = open(["h2", {}, "Hi"])
    expect(nodes(split(heading, textId(heading, "Hi"), 2, 2).root)).toEqual([["h2", {}, "Hi"]])
    expect(textsOf(split(heading, textId(heading, "Hi"), 2, 2).root).map(({ tag }) => tag)).toEqual(["h2", "p"])
    expect(textsOf(split(heading, textId(heading, "Hi"), 0, 0).root).map(({ tag }) => tag)).toEqual(["p", "h2"])
  })

  test("in an empty last line of a quote leaves it, and the quote with it when it held nothing else", () => {
    const only = open(["blockquote", {}, p()])
    expect(split(only, textId(only, ""), 0, 0).root.blocks!.map(({ tag }) => tag)).toEqual(["p"])
    const last = open(["blockquote", {}, p("a"), p()])
    const { root } = split(last, textId(last, ""), 0, 0)
    expect(root.blocks!.map(({ tag }) => tag)).toEqual(["blockquote", "p"])
    expect(nodes(root)).toEqual([["blockquote", {}, p("a")]])
  })

  test("in an item makes the next one, a task unchecked; an empty item leaves the list, which starts again after it", () => {
    const root = open(["ul", {}, ["li", { checked: true }, "ab"]])
    expect(nodes(split(root, textId(root, "ab"), 1, 1).root)).toEqual([
      ["ul", {}, ["li", { checked: true }, "a"], ["li", { checked: false }, "b"]],
    ])
    const list = open(["ol", { start: 1 }, li("a"), li(), li("c")])
    const { root: next } = split(list, textId(list, ""), 0, 0)
    expect(nodes(next)).toEqual([
      ["ol", { start: 1 }, li("a")],
      ["ol", { start: 2 }, li("c")],
    ])
    expect(textsOf(next)).toHaveLength(3)
  })
})

describe("Backspace at the start", () => {
  const joined = (text: string, ...content: MdNode[]) => {
    const root = open(...content)
    return nodes(join(root, textId(root, text)).root)
  }
  test("joins the text before, unwraps a heading, an item and a quote, and stops at a table", () => {
    expect(joined("b", p("a"), p("b"))).toEqual([p("ab")])
    expect(joined("b", p("a"), ["h2", {}, "b"])).toEqual([p("a"), p("b")])
    expect(joined("b", ul(li("a"), li("b")))).toEqual([ul(li("a")), p("b")])
    expect(joined("a", ["blockquote", {}, p("a"), p("b")])).toEqual([p("a"), ["blockquote", {}, p("b")]])
    const table: MdNode = ["table", {}, ["thead", {}, ["tr", {}, ["th", {}, "A"]]]]
    expect(joined("b", table, p("b"))).toEqual([table, p("b")])
  })

  test("joins only the text right before: after a list or quote that ends in code nothing moves and the code is next", () => {
    const code: MdNode = ["pre", {}, ["code", {}, "x\n"]]
    for (const before of [
      ul(li("run", code)),
      ul(li("a"), li("run", ul(li("b", code)))),
      ["blockquote", {}, p("a"), code],
    ] as MdNode[]) {
      const root = open(before, p("after"))
      const next = join(root, textId(root, "after"))
      expect(next.root).toBe(root)
      let last = root.blocks![0]!
      while (last.blocks) last = last.blocks.at(-1)!
      expect([last.tag, next.focus!.id]).toEqual(["pre", last.id])
    }
    expect(joined("b", ul(li("a", ul(li("deep")))), p("b"))).toEqual([ul(li("a", ul(li("deepb"))))])
  })
})

describe("lists, quotes and headings", () => {
  test("indent puts an item in the one before, outdent takes it out with the items after it in it", () => {
    const root = open(ul(li("a"), li("b"), li("c")))
    const item = (one: Block, text: string): number => {
      const find = (at: Block): Block | undefined =>
        at.tag === "li" && at.blocks![0]?.inline?.join("") === text ? at : at.blocks?.map(find).find(Boolean)
      return find(one)!.id
    }
    const once = indent(root, item(root, "b")).root
    expect(nodes(once)).toEqual([ul(li("a", ul(li("b"))), li("c"))])
    const twice = indent(once, item(once, "c")).root
    expect(nodes(twice)).toEqual([ul(li("a", ul(li("b"), li("c"))))])
    expect(nodes(outdent(twice, item(twice, "b")).root)).toEqual([ul(li("a"), li("b", ul(li("c"))))])
    expect(nodes(indent(root, item(root, "a")).root)).toEqual(nodes(root))
  })

  test("a paragraph becomes a list, another kind, a task, and a paragraph again", () => {
    const root = open(p("a"))
    const id = textId(root, "a")
    const bullets = toggleList(root, id, "ul").root
    expect(nodes(bullets)).toEqual([ul(li("a"))])
    const numbers = toggleList(bullets, id, "ol").root
    expect(nodes(numbers)).toEqual([["ol", { start: 1 }, li("a")]])
    expect(nodes(toggleList(numbers, id, "ul", false).root)).toEqual([["ul", {}, ["li", { checked: false }, "a"]]])
    expect(nodes(toggleList(numbers, id, "ol").root)).toEqual([p("a")])
  })

  test("a quote around a paragraph and away, and a heading that keeps its id while it is one", () => {
    const root = open(p("a"))
    const id = textId(root, "a")
    const quoted = toggleQuote(root, id).root
    expect(nodes(quoted)).toEqual([["blockquote", {}, p("a")]])
    expect(nodes(toggleQuote(quoted, id).root)).toEqual([p("a")])
    const heading = open(["h2", { id: "x" }, "a"])
    const at = textId(heading, "a")
    expect(nodes(retag(heading, at, "h3").root)).toEqual([["h3", { id: "x" }, "a"]])
    expect(nodes(retag(heading, at, "p").root)).toEqual([p("a")])
  })
})

describe("blocks", () => {
  test("move stays in its parent and remove leaves a place for the caret", () => {
    const root = open(p("a"), ul(li("b"), li("c")))
    const focus = { id: 0, at: 0 }
    expect(nodes(move(root, textId(root, "c"), -1, focus).root)).toEqual([p("a"), ul(li("c"), li("b"))])
    expect(nodes(move(root, textId(root, "b"), -1, focus).root)).toEqual(nodes(root))
    expect(nodes(move(root, textId(root, "a"), 1, focus).root)).toEqual([ul(li("b"), li("c")), p("a")])
    const one = open(p("a"))
    const left = remove(one, textId(one, "a"))
    expect(nodes(left.root)).toEqual([])
    expect(left.focus).toEqual({ id: textsOf(left.root)[0]!.id, at: "end" })
  })

  test("remove takes the block alone, and the item, list or quote it leaves empty with it", () => {
    const tagged = (one: Block, tag: string): Block | undefined =>
      one.tag === tag ? one : one.blocks?.map((inner) => tagged(inner, tag)).find((found) => found)
    const without = (tag: string, ...given: MdNode[]) => {
      const root = open(...given)
      return nodes(remove(root, tagged(root, tag)!.id).root)
    }
    const item: MdNode = ["li", {}, ["hr", {}], p("text"), ul(li("inner"))]
    expect(without("hr", ul(item, li("b")))).toEqual([ul(["li", {}, p("text"), ul(li("inner"))], li("b"))])
    expect(without("hr", ul(["li", {}, ["hr", {}]], li("b")))).toEqual([ul(li("b"))])
    expect(without("hr", p("a"), ul(["li", {}, ["blockquote", {}, ["hr", {}]]]))).toEqual([p("a")])
  })

  test("a block goes after the one the caret is in, in place of an empty paragraph", () => {
    const root = open(ul(li("a")), p("b"))
    expect(nodes(insert(root, textId(root, "a"), [newTable()]).root).map((node) => (node as MdNode[])[0])).toEqual([
      "ul",
      "table",
      "p",
    ])
    const empty = rootOf(undefined, known)
    expect(insert(empty, textsOf(empty)[0]!.id, [newTable()]).root.blocks).toHaveLength(1)
  })

  test("rows and columns, added with the alignment of the header; the header and the last column stay", () => {
    let root = open(["table", {}, ["thead", {}, ["tr", {}, ["th", { align: "right" }, "A"]]]])
    root = changeTable(root, textId(root, "A"), "row", 1).root
    expect(nodes(root)).toEqual([
      [
        "table",
        {},
        ["thead", {}, ["tr", {}, ["th", { align: "right" }, "A"]]],
        ["tbody", {}, ["tr", {}, ["td", { align: "right" }]]],
      ],
    ])
    root = changeTable(root, textId(root, "A"), "column", 1).root
    expect(nodes(root)[0]).toEqual([
      "table",
      {},
      ["thead", {}, ["tr", {}, ["th", { align: "right" }, "A"], ["th", {}]]],
      ["tbody", {}, ["tr", {}, ["td", { align: "right" }], ["td", {}]]],
    ])
    expect(nodes(changeTable(root, textId(root, "A"), "row", -1).root)).toEqual(nodes(root))
    const single = changeTable(root, textId(root, "A"), "column", -1).root
    expect(nodes(changeTable(single, textsOf(single)[0]!.id, "column", -1).root)).toEqual(nodes(single))
  })

  test("pasted blocks stand between the halves of the text", () => {
    const root = open(p("onetwo"))
    expect(nodes(insertNodes(root, textId(root, "onetwo"), 3, 3, [["h2", {}, "X"], p("Y")]).root)).toEqual([
      p("one"),
      ["h2", {}, "X"],
      p("Y"),
      p("two"),
    ])
    const list = open(ul(li("ab")))
    expect(nodes(insertNodes(list, textId(list, "ab"), 1, 1, [ul(li("X"), li("Y"))]).root)).toEqual([
      ul(li("a"), li("X"), li("Y"), li("b")),
    ])
  })

  test("pasted blocks go into the item of a later paragraph, and a pasted list leaves what is under an item's text under it", () => {
    const item = open(ul(li(p("one"), p("two"))))
    expect(nodes(insertNodes(item, textId(item, "two"), 1, 1, [p("X"), p("Y")]).root)).toEqual([
      ul(li(p("one"), p("t"), p("X"), p("Y"), p("wo"))),
    ])
    const code: MdNode = ["pre", {}, ["code", {}, "x\n"]]
    const under = open(ul(li("ab", code)))
    const paste = (at: number) => nodes(insertNodes(under, textId(under, "ab"), at, at, [ul(li("X"))]).root)
    expect(paste(1)).toEqual([ul(li("a"), li("X"), li("b", code))])
    expect(paste(2)).toEqual([ul(li("ab", code), li("X"))])
    const done = open(ul(["li", { checked: true }, "ab"]))
    expect(nodes(insertNodes(done, textId(done, "ab"), 0, 0, [ul(li("X"))]).root)).toEqual([
      ul(li("X"), ["li", { checked: true }, "ab"]),
    ])
  })

  test("a change of one block keeps the objects of the others", () => {
    const root = open(p("a"), p("b"))
    const next = change(root, textId(root, "b"), (one) => [{ ...one, inline: ["c"] }])
    expect(next.blocks![0]).toBe(root.blocks![0]!)
  })
})

/** A body in a document as an editor keeps it, whose changes are written with `run`. */
function written(...content: MdNode[]) {
  const document = new CrdtDocument("a.a.0")
  document.apply(documentFrom(["root", {}, ...content] as MdRoot))
  return editorOf(document)
}
function editorOf(document: CrdtDocument) {
  const keys: Keys = new Map()
  let root = treeOf(bodyView(document), known, keys)
  let edits = 0
  return {
    document,
    root: () => root,
    id: (text: string) => textId(root, text),
    run(act: (root: Block) => Change) {
      const next = act(root)
      const { step } = document.edit((draft) => {
        for (const [key, id] of writeChange(draft, root, next, `e${edits++}`)) keys.set(key, id)
      })
      root = treeOf(bodyView(document), known, keys, root)
      expect(nodes(root)).toEqual(nodes(next.root))
      expect(isSameBody(bodyOf(document), astOf(next.root))).toBe(true)
      return step
    },
    read: () => (root = treeOf(bodyView(document), known, keys, root)),
  }
}

describe("a change written into the document", () => {
  const focus = { id: 0, at: 0 }
  const table: MdNode = [
    "table",
    {},
    ["thead", {}, ["tr", {}, ["th", {}, "A"], ["th", {}, "B"]]],
    ["tbody", {}, ["tr", {}, ["td", {}, "1"], ["td", {}, "2"]]],
  ]

  test("gives the body its blocks say, for each thing the editor does", () => {
    const acts: Array<[MdNode[], string, (root: Block, id: number) => Change]> = [
      [[p("onetwo")], "onetwo", (root, id) => split(root, id, 3, 3)],
      [[p("onetwo")], "onetwo", (root, id) => split(root, id, 2, 4)],
      [[["h2", { id: "x" }, "Hi"]], "Hi", (root, id) => split(root, id, 0, 0)],
      [[ul(li("a"), li("b"))], "a", (root, id) => split(root, id, 1, 1)],
      [[["blockquote", {}, p("a"), p()]], "", (root, id) => split(root, id, 0, 0)],
      [[p("a"), p("b")], "b", (root, id) => join(root, id)],
      [[ul(li("a"), li("b"), li("c"))], "b", (root, id) => join(root, id)],
      [[["ol", { start: 3 }, li("a"), li("b"), li("c")]], "b", (root, id) => toggleList(root, id, "ol")],
      [[p("a"), ul(li("b"))], "a", (root, id) => toggleList(root, id, "ul", false)],
      [[p("a")], "a", (root, id) => toggleQuote(root, id)],
      [[["blockquote", {}, p("a"), p("b")]], "a", (root, id) => toggleQuote(root, id)],
      [[["h2", { id: "x" }, "a"]], "a", (root, id) => retag(root, id, "p")],
      [[p("a"), ul(li("b"), li("c"))], "c", (root, id) => move(root, id, -1, focus)],
      [[p("a"), table, p("b")], "a", (root, id) => move(root, id, 1, focus)],
      [[p("a"), ["callout", { type: "tip" }, p("in")], p("b")], "in", (root, id) => remove(root, id)],
      [[p("a"), table, p("b")], "a", (root, id) => insert(root, id, [newTable()])],
      [[table], "1", (root, id) => changeTable(root, id, "row", 1)],
      [[table], "1", (root, id) => changeTable(root, id, "row", -1)],
      [[table], "1", (root, id) => changeTable(root, id, "column", 1)],
      [[table], "1", (root, id) => changeTable(root, id, "column", -1)],
      [[p("ab"), p("c")], "ab", (root, id) => insertNodes(root, id, 1, 1, [["h2", {}, "X"], p("Y")])],
      [[ul(li("ab"))], "ab", (root, id) => insertNodes(root, id, 1, 1, [ul(li("X"), li("Y"))])],
    ]
    for (const [content, text, act] of acts) {
      const { run, id } = written(...content)
      run((root) => act(root, id(text)))
    }
  })

  test("is undone with the step it gave", () => {
    const content = [p("onetwo"), ul(li("a"), li("b"))]
    const { run, id, document } = written(...content)
    const steps = [
      run((root) => split(root, id("onetwo"), 3, 3)),
      run((root) => join(root, id("b"))),
      run((root) => toggleQuote(root, id("two"))),
    ]
    for (const step of steps.reverse()) document.undo(step)
    expect(isSameBody(bodyOf(document), ["root", {}, ...content] as MdRoot)).toBe(true)
  })

  test("a block that did not change stays the same object, also after what somebody else typed beside it", () => {
    const { run, id, read, root, document } = written(p("a"), p("b"))
    const [first] = root().blocks!
    run((now) => retag(now, id("b"), "h2"))
    expect(root().blocks![0]).toBe(first!)
    const other = editorOf(document.fork("b.b.0"))
    other.run((now) => retag(now, other.id("b"), "h3"))
    document.apply(other.document.since(document.version))
    expect(read().blocks![0]).toBe(first!)
    expect(root().blocks![1]!.tag).toBe("h3")
  })

  test("what two did to one text at once is in both", () => {
    const one = written(p("onetwo"), p("last"))
    const two = editorOf(one.document.fork("b.b.0"))
    one.run((root) => split(root, one.id("onetwo"), 3, 3))
    two.run((root) => ({ root: change(root, two.id("onetwo"), (each) => [{ ...each, inline: ["onetwo!"] }]) }))
    two.run((root) => move(root, two.id("last"), -1, focus))
    const [ops, others] = [one.document.since(two.document.version), two.document.since(one.document.version)]
    one.document.apply(others)
    two.document.apply(ops)
    expect(nodes(one.read())).toEqual([p("last"), p("one"), p("two!")])
    expect(nodes(two.read())).toEqual(nodes(one.root()))
  })
})
