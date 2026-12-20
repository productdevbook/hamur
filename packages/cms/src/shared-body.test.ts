import { describe, expect, test } from "bun:test"
import { Glob } from "bun"
import { relative } from "node:path"
import { parseMarkdown, type MdNode, type MdRoot } from "hamur/markdown"
import { CrdtDocument, type CrdtDraft, type CrdtSpan } from "hamur/markdown/internal"
import { documentProblem } from "./body.ts"
import {
  bodyMark,
  bodyOf,
  bodySize,
  bodyView,
  documentFrom,
  isSameBody,
  mergeBody,
  type BodyBlock,
} from "./shared-body.ts"

const root = `${import.meta.dir}/../../..`
const body = (...nodes: MdNode[]): MdRoot => ["root", {}, ...nodes]
const p = (...children: MdNode[]): MdNode => ["p", {}, ...children]
const row = (tag: string, ...cells: string[]): MdNode => ["tr", {}, ...cells.map((cell): MdNode => [tag, {}, cell])]
const table = (head: string[], ...rows: string[][]): MdNode => [
  "table",
  {},
  ["thead", {}, row("th", ...head)],
  ...(rows.length ? [["tbody", {}, ...rows.map((cells) => row("td", ...cells))] as MdNode] : []),
]
const opened = (stored: MdRoot, site: string) => {
  const document = new CrdtDocument(site)
  document.apply(JSON.parse(JSON.stringify(documentFrom(stored))))
  return document
}
const pair = (...nodes: MdNode[]) => [opened(body(...nodes), "ada.1"), opened(body(...nodes), "bob.1")] as const
function exchange(...copies: CrdtDocument[]): void {
  const all = copies.map((one) => one.since())
  for (const one of copies) for (const ops of all) one.apply(ops)
  for (const one of copies) expect(one.digest()).toBe(copies[0]!.digest())
}
const leaves = (one: BodyBlock): BodyBlock[] => (one.blocks ? one.blocks.flatMap(leaves) : [one])
const textOf = (text: readonly CrdtSpan[] = []) => text.map((one) => one.text ?? "*").join("")
/** The block that shows `text`. */
const at = (document: CrdtDocument, text: string) =>
  leaves(bodyView(document)).find((one) => textOf(one.text) === text)!
const frameOf = (document: CrdtDocument, kind: string, index = 0): BodyBlock => {
  const read = (one: BodyBlock): BodyBlock[] => [
    ...(one.kind === kind ? [one] : []),
    ...(one.blocks ?? []).flatMap(read),
  ]
  return read(bodyView(document))[index]!
}
const typed = (text: string): CrdtSpan[] => [{ text, marks: {} }]

const BODIES: Array<[string, MdRoot]> = [
  ["nothing", body()],
  [
    "texts",
    body(["h2", { id: "own" }, "Plan"], p("one ", ["strong", {}, "two ", ["em", {}, "three"]], " four"), p("last")),
  ],
  [
    "a tight list in a list",
    body(["ul", {}, ["li", {}, "a", ["ul", {}, ["li", { checked: true }, "b"]]], ["li", {}, "c"]]),
  ],
  ["a loose numbered list", body(["ol", { start: 3 }, ["li", {}, p("a"), p("b")], ["li", {}, p("c")]], p("behind"))],
  [
    "a quote with code",
    body(["blockquote", {}, p("said"), ["pre", { language: "ts" }, ["code", {}, "let a\n"]]], ["hr", {}]),
  ],
  ["a table", body(p("over"), table(["a", "b"], ["1", "2"], ["3", "4"]))],
  [
    "a component with slots",
    body(["callout", { type: "tip", list: [1] }, p("in it"), ["template", { slot: "title" }, "A title"]]),
  ],
  ["images", body(p(["img", { src: "/a.png", alt: "A" }]), p("see ", ["img", { src: "/b.png" }], ["br", {}], "there"))],
]
const ODD: Array<[string, MdRoot]> = [
  ["props of the document", ["root", { lang: "en" }, p("a")]],
  ["an empty paragraph", body(p(), p(" "), p("a"))],
  [
    "an empty item, quote and component",
    body(["ul", {}, ["li", {}]], ["blockquote", {}], ["counter", {}], ["callout", {}, ["template", {}]]),
  ],
  ["an empty list", body(["ul", {}])],
  ["text without a paragraph", body("a", ["em", {}, "b"], ["blockquote", {}, "c"])],
  ["two links side by side", body(p(["a", { href: "/" }, "a"], ["a", { href: "/" }, "b"], ["a", { href: "/" }, "c"]))],
  [
    "two links side by side with their props in another order",
    body(p(["a", { href: "/", title: "x" }, "a"], ["a", { title: "x", href: "/" }, "b"])),
  ],
  ["an element without text and one in itself", body(p("a", ["a", { id: "x" }], ["em", {}, "b", ["em", {}, "c"]]))],
  ["a mark in code", body(p(["code", {}, "a", ["strong", {}, "b"]], ["strong", {}, ["code", {}, "c"]]))],
  ["highlighted code", body(["pre", { language: "ts" }, ["code", {}, ["span", { class: "k" }, "let"], " a\n"]])],
  ["code without a line end", body(["pre", {}, ["code", {}, "a"]], ["pre", {}])],
  ["rows of other lengths", body(["table", {}, ["tbody", {}, row("td", "1"), row("td", "1", "2")]])],
  [
    "raw HTML and an unsafe link",
    body(["html", {}, "<b>x</b>\n"], p(["a", { href: "javascript:x" }, "a"], ["html", {}, "<i>"])),
  ],
  [
    "an image in a paragraph with props",
    body(["p", { id: "x" }, ["img", { src: "/a.png" }]], ["ul", {}, ["li", {}, ["img", { src: "/a.png" }]]]),
  ],
  ["a component between texts", body(["callout", {}, "a", ["badge", {}, "b"], "c"])],
]

describe("a body as a document", () => {
  for (const [name, stored] of [...BODIES, ...ODD])
    test(`holds ${name}`, () => {
      expect(documentProblem(stored, [])).toBeUndefined()
      expect(bodyOf(opened(stored, "ada.1"))).toEqual(stored)
      expect(documentFrom(stored)).toEqual(documentFrom(structuredClone(stored)))
    })

  const files = [
    ...new Glob("**/*.md").scanSync({ cwd: `${root}/packages/hamur/src/markdown/fixtures`, absolute: true }),
    ...new Glob("**/*.md").scanSync({ cwd: `${root}/apps/web/content`, absolute: true }),
  ].sort()
  for (const path of files)
    test(`holds ${relative(root, path)}`, async () => {
      const { ast } = await parseMarkdown(await Bun.file(path).text(), { html: true })
      const now = bodyOf(opened(ast, "ada.1"))
      if (!isSameBody(now, ast)) expect(now).toEqual(ast)
    })

  test("nests as deep as a body may", () => {
    let deep: MdNode = p("deep")
    for (let depth = 0; depth < 63; depth++) deep = ["blockquote", {}, deep]
    expect(documentProblem(body(deep), [])).toBeUndefined()
    expect(bodyOf(opened(body(deep), "ada.1"))).toEqual(body(deep))
  })
})

/** Mulberry32: the same numbers for the same seed. */
function randomOf(seed: number): (below: number) => number {
  let state = seed
  return (below) => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) % below
  }
}

/** One change an editor makes, or one a forged message holds. */
function mutate(draft: CrdtDraft, view: BodyBlock, random: (below: number) => number): void {
  const blocks = draft.blocks()
  const frames = [...draft.frames().keys()]
  const frame = () => frames[random(frames.length)]!
  const kinds = ["list", "item", "quote", "table", "row", "component", "slot", "other"]
  const leaf = ["text", "cell", "code", "rule", "image", "kept", "other"]
  if (!blocks.length) return void draft.add(undefined, [{ attrs: { kind: "text" }, in: "", text: typed("a") }])
  const index = random(blocks.length)
  const { id, text } = blocks[index]!
  const { length } = textOf(text)
  const from = random(length + 1)
  const tables = leaves(view).filter((one) => one.kind === "cell" && !one.isMissing)
  const cell = tables[random(tables.length || 1)]
  switch (random(14)) {
    case 0:
      return draft.type(id, from, typed("xyz".slice(random(3))))
    case 1:
      return draft.cut(id, from, from + 2)
    case 2:
      return draft.mark(id, from, from + 3, ["strong", "a", "code", "u", "script"][random(5)]!, [
        random(3),
        { href: ["/", "javascript:x", 1][random(3)] },
      ])
    case 3:
      return void draft.split(id, from, { attrs: { kind: leaf[random(leaf.length)]!, tag: "p" } })
    case 4:
      if (index) draft.join(id, blocks[index - 1]!.id)
      return
    case 5:
      return draft.remove(id)
    case 6:
      return draft.move([id], blocks[random(blocks.length + 1)]?.id)
    case 7:
      return draft.put(id, frame())
    case 8:
      return draft.put(frames.at(-1 - random(frames.length))! || id, frame())
    case 9: {
      const made = draft.frame(
        { kind: kinds[random(kinds.length)]!, tag: ["ol", "callout", "Bad Tag"][random(3)]! },
        frame(),
      )
      return draft.put(id, made)
    }
    case 10:
      return draft.set(random(2) ? id : frame(), {
        tag: ["ul", "h2", "script", 7][random(4)],
        "p.src": [1, "/a", "data:x"][random(3)],
        "p.onclick": "x",
        "p.start": random(5),
        bare: [true, "x"][random(2)],
        node: [["html", {}, "<b>"], ["badge", {}], 1, ["tr", {}]][random(4)],
      })
    case 11:
      return void draft.type(id, from, [
        { atom: [["img", { src: "/a" }], ["br", {}], ["html", {}, "<b>"], 5, ["p", {}, 3]][random(5)], marks: {} },
      ])
    case 12:
      // The row or the column of a cell.
      if (!cell) return
      for (const one of random(2)
        ? tables.filter(({ column }) => column === cell.column)
        : tables.filter(
            (each) => blocks.find((b) => b.id === each.id)?.in === blocks.find((b) => b.id === cell.id)?.in,
          ))
        draft.remove(one.id)
      return
    default:
      if (cell)
        draft.add(cell.id, [{ attrs: { kind: "cell", column: `n${random(3)}` }, text: random(2) ? typed("n") : [] }])
  }
}

describe("what changes made at once leave behind", () => {
  test("has the shape a save takes after any of them, and is one body in every copy", () => {
    const stored = body(...BODIES.flatMap(([, [, , ...nodes]]) => nodes as MdNode[]))
    const base = opened(stored, "0")
    for (let seed = 1; seed <= 1000; seed++) {
      const random = randomOf(seed)
      const copies = ["ada.1", "bob.1", "cy.1"].map((site) => base.fork(site))
      const check = (one: CrdtDocument) => {
        const problem = documentProblem(bodyOf(one), [])
        if (problem) throw new Error(`seed ${seed}: ${problem.path.join(".")}: ${problem.message}`)
      }
      for (let left = 3 + random(8); left > 0; left--) {
        const one = copies[random(3)]!
        const view = bodyView(one)
        one.edit((draft) => mutate(draft, view, random))
        check(one)
        if (!random(3)) copies[random(3)]!.apply(one.since())
      }
      exchange(...copies)
      check(copies[0]!)
      expect(bodyOf(copies[1]!)).toEqual(bodyOf(copies[0]!))
    }
  }, 180_000)

  test("two rows removed by two members leave the head, two columns no table", () => {
    const [a, b] = pair(table(["h", "i"], ["1", "2"], ["3", "4"]), p("end"))
    const removed = (one: CrdtDocument, ...cells: string[]) =>
      one.edit((draft) => {
        for (const { id } of cells.map((text) => at(one, text))) draft.remove(id)
      })
    removed(a, "1", "2")
    removed(b, "3", "4")
    exchange(a, b)
    expect(bodyOf(a)).toEqual(body(table(["h", "i"]), p("end")))
    const [c, d] = pair(table(["h", "i"], ["1", "2"]), p("end"))
    removed(c, "h", "1")
    removed(d, "i", "2")
    exchange(c, d)
    expect(bodyOf(c)).toEqual(body(p("end")))
  })

  test("a row added beside a column has its cells under the right heads, and a cell for the new one", () => {
    const [a, b] = pair(table(["h", "i"], ["1", "2"]))
    a.edit((draft) => {
      const added = draft.frame({ kind: "row" }, frameOf(a, "table").id)
      const [first, second] = frameOf(a, "row", 1).blocks!.map(({ column }) => column)
      draft.add(at(a, "2").id, [
        { attrs: { kind: "cell", column: first }, in: added, text: typed("3") },
        { attrs: { kind: "cell", column: second }, in: added, text: typed("4") },
      ])
    })
    b.edit((draft) => {
      for (const [text, own] of [
        ["h", "new"],
        ["1", "n"],
      ])
        draft.add(at(b, text!).id, [{ attrs: { kind: "cell", column: "added" }, text: typed(own!) }])
    })
    exchange(a, b)
    expect(bodyOf(a)).toEqual(
      body([
        "table",
        {},
        ["thead", {}, row("th", "h", "new", "i")],
        ["tbody", {}, row("td", "1", "n", "2"), ["tr", {}, ["td", {}, "3"], ["td", {}], ["td", {}, "4"]]],
      ]),
    )
    expect(frameOf(a, "row", 2).blocks![1]).toMatchObject({ isMissing: true, column: "added" })
  })

  test("what one types in a column the other removes stands in a column at the end", () => {
    const [a, b] = pair(table(["h", "i"], ["1", "2"]))
    a.edit((draft) => {
      for (const { id } of ["h", "1"].map((text) => at(a, text))) draft.remove(id)
    })
    b.edit((draft) => draft.type(at(b, "1").id, 1, typed("!")))
    exchange(a, b)
    expect(bodyOf(a)).toEqual(
      body(["table", {}, ["thead", {}, ["tr", {}, ["th", {}, "i"], ["th", {}]]], ["tbody", {}, row("td", "2", "!")]]),
    )
  })

  test("a list with a paragraph between its items stands twice and counts on", () => {
    const [a] = pair(["ol", { start: 3 }, ["li", {}, "a"], ["li", {}, "b"], ["li", {}, "c"]])
    a.edit((draft) => draft.put(at(a, "b").id, ""))
    expect(bodyOf(a)).toEqual(
      body(["ol", { start: 3 }, ["li", {}, "a"]], p("b"), ["ol", { start: 4 }, ["li", {}, "c"]]),
    )
  })

  test("a row that lost its table and an item that lost its list are paragraphs", () => {
    const [a] = pair(table(["h"], ["1"]), ["ul", {}, ["li", {}, "a"]])
    a.edit((draft) => {
      draft.put(frameOf(a, "row", 1).id, "")
      draft.put(frameOf(a, "item").id, "")
    })
    expect(bodyOf(a)).toEqual(body(table(["h"]), p("1"), p("a")))
  })

  test("what a save refuses is left out when a member wrote it, and its text stays", () => {
    const [a] = pair(p("word"), ["pre", {}, ["code", {}, "let a\n"]])
    const [text, code] = [at(a, "word").id, at(a, "let a").id]
    a.edit((draft) => {
      draft.mark(text, 0, 2, "a", [0, { href: "javascript:x" }])
      draft.mark(text, 2, 4, "strong", bodyMark("strong").value)
      draft.type(text, 4, [{ atom: ["html", {}, "<b>"], marks: {} }])
      draft.set(text, { "p.onclick": "x", "p.id": "y", tag: "script" })
      draft.mark(code, 0, 3, "strong", bodyMark("strong").value)
      draft.add(code, [
        { attrs: { kind: "kept", node: ["html", {}, "<b>"] }, text: typed("typed in it") },
        { attrs: { kind: "image", "p.src": "data:x" } },
      ])
    })
    expect(bodyOf(a)).toEqual(
      body(["p", { id: "y" }, "wo", ["strong", {}, "rd"]], ["pre", {}, ["code", {}, "let a\n"]], p("typed in it")),
    )
  })
})

describe("a document a forged message made", () => {
  test("has no cells beside those that are there when its tables would have too many", () => {
    const [a] = pair(table(["h"], ["1"]), p("end"))
    const { id } = frameOf(a, "table")
    const add = (rows: number, columns: number) =>
      a.edit((draft) => {
        const [first, last] = [frameOf(a, "row").id, at(a, "1").id]
        const cells = (count: number, within: string) =>
          Array.from({ length: count }, () => ({ attrs: { kind: "cell" }, in: within, text: typed("x") }))
        draft.add(at(a, "h").id, cells(columns, first))
        for (let row = 0; row < rows; row++) draft.add(last, cells(1, draft.frame({ kind: "row" }, id)))
      })
    add(50, 50)
    expect(bodyView(a).isOver).toBeUndefined()
    expect(leaves(frameOf(a, "table")).length).toBeGreaterThan(5000)
    add(200, 200)
    expect(bodyView(a).isOver).toBe(true)
    expect(leaves(frameOf(a, "table")).length).toBe(2 + 50 + 50 + 200 + 200)
  })

  test("gives cells that name one column one each", () => {
    const [a] = pair(table(["h"], ["1"]))
    const cell = { attrs: { kind: "cell", column: "c0" }, text: typed("x") }
    a.edit((draft) => draft.add(at(a, "h").id, [cell, cell, { ...cell, attrs: { kind: "cell", column: "c0#1" } }]))
    const columns = frameOf(a, "row").blocks!.map(({ column }) => column)
    expect(columns).toHaveLength(4)
    expect(new Set(columns).size).toBe(4)
  })

  test("says how long its body is without writing it out", () => {
    const [a] = pair(p("ab".repeat(500)))
    const { id } = at(a, "ab".repeat(500))
    a.edit((draft) => {
      draft.mark(id, 0, 1000, "a", [200, { href: `/${"x".repeat(10_000)}` }])
      for (let from = 0; from < 1000; from += 2) draft.mark(id, from, from + 1, "em", [0, {}])
    })
    const now = bodyOf(a)
    expect(bodySize(now)).toBeGreaterThan(1000 * 10_000)
    expect(bodySize(now)).toBeLessThanOrEqual(JSON.stringify(now).length)
  })

  test("stands no deeper than a save takes, with text in a block that holds none too", () => {
    let deep: MdNode = p("deep")
    for (let depth = 0; depth < 58; depth++) deep = ["blockquote", {}, deep]
    const [a] = pair(deep)
    a.edit((draft) => {
      const made = draft.add(at(a, "deep").id, [{ attrs: { kind: "kept", node: ["badge", {}] }, text: typed("text") }])
      for (let count = 0; count < 20; count++)
        draft.mark(made[0]!, 0, 4, count ? `em#${count}` : "em", [count, { id: `${count}` }])
    })
    expect(documentProblem(bodyOf(a), [])).toBeUndefined()
    expect(JSON.stringify(bodyOf(a))).toContain('"text"')
  })
})

describe("a body saved without the document", () => {
  test("reads the document a few times, however many of its blocks differ", () => {
    const stored = body(...Array.from({ length: 300 }, (_, index) => p(`the old text ${index} of it`)))
    const next = body(...Array.from({ length: 300 }, (_, index) => p(`quite another one, number ${index}`)))
    const document = opened(stored, "v2")
    const before = document.walks
    mergeBody(document, next)
    expect(document.walks - before).toBeLessThan(5)
    expect(bodyOf(document)).toEqual(next)
  })

  for (const [from, stored] of BODIES)
    for (const [to, next] of BODIES)
      test(`${from} becomes ${to}`, () => {
        const document = opened(stored, "v2")
        const ops = mergeBody(document, next)
        expect(bodyOf(document)).toEqual(next)
        if (stored === next) expect(ops).toEqual([])
        const other = opened(stored, "ada.1")
        other.apply(ops)
        expect(bodyOf(other)).toEqual(next)
      })

  test("leaves beside it what another typed and did not save, in the words both have", () => {
    const stored = body(p("one two three"), p("second"), table(["h", "i"], ["1", "2"]))
    const [saved, tab] = [opened(stored, "v2"), opened(stored, "ada.1")]
    tab.edit((draft) => draft.type(at(tab, "one two three").id, 13, typed(" four")))
    tab.edit((draft) => draft.type(at(tab, "2").id, 1, typed("!")))
    mergeBody(saved, body(p("new first"), p("zero one two three"), table(["h", "x", "i"], ["1", "y", "2"])))
    exchange(saved, tab)
    expect(bodyOf(tab)).toEqual(
      body(p("new first"), p("zero one two three four"), table(["h", "x", "i"], ["1", "y", "2!"])),
    )
  })

  test("leaves an empty paragraph somebody is about to type in", () => {
    const document = opened(body(p("one")), "ada.1")
    document.edit((draft) => draft.split(at(document, "one").id, 3, { attrs: { kind: "text", tag: "p" } }))
    const saved = document.fork("v2")
    mergeBody(saved, body(p("one"), p("end")))
    expect(bodyOf(saved)).toEqual(body(p("one"), p("end")))
    expect(
      leaves(bodyView(saved))
        .map(({ text }) => textOf(text))
        .sort(),
    ).toEqual(["", "end", "one"])
  })
})
