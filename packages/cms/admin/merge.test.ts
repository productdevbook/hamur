import { describe, expect, test } from "bun:test"
import type { MdNode, MdRoot } from "hamur/markdown"
import { readMarkdown } from "../src/server/admin/markdown.ts"
import { markedSource, mergedDocument, sourceOf } from "./merge.ts"

const blocks = [{ name: "callout", schema: {}, props: ["type"] }]
const p = (...children: MdNode[]): MdNode => ["p", {}, ...children]

/** The nodes after the source of `stored` is edited. */
async function edited(stored: MdNode[], change: (source: string) => string): Promise<MdNode[]> {
  const document: MdRoot = ["root", {}, ...stored]
  const read = (markdown: string) =>
    readMarkdown(markdown, { syntax: {}, blocks, stored: async () => ({ data: {}, body: document }) })
  const source = sourceOf(document)
  const text = change(source)
  expect(text).not.toBe(source)
  return mergedDocument(document, await read(markedSource(document)), await read(text)).slice(2) as MdNode[]
}

const NO_FORM: Array<[string, MdNode]> = [
  ["a bold text that ends with a space", p(["strong", {}, "word "], "next")],
  ["an emphasis of a space", p("a", ["em", {}, " "], "b")],
  ["a break at the end", p("line", ["br", {}])],
  ["a paragraph of a break", p(["br", {}])],
  ["two texts side by side", p("one ", "two")],
  ["an empty paragraph with an id", ["p", { id: "here" }]],
  ["a heading with its own id", ["h2", { id: "own" }, "Plan"]],
  ["a link with a prop", p(["a", { href: "/a", target: "_blank" }, "a"])],
  ["highlighted code", ["pre", { language: "ts" }, ["code", {}, ["span", { class: "k" }, "let"], " a\n"]]],
  ["HTML with a blank line", ["html", {}, "<div>\n\n<p>a</p>\n\n</div>\n"]],
  ["HTML in a quote", ["blockquote", {}, ["html", {}, "<b>a</b>"]]],
  ["a list of a text and a paragraph", ["ul", {}, ["li", {}, "a"], ["li", {}, p("b")]]],
]

describe("an edit in the source", () => {
  test.each(NO_FORM)("leaves %s as it is stored, beside it and in a component, a quote and a list", async (_, node) => {
    const change = (source: string) => source.replace("Edit me", "Edited")
    const around = (text: string, inside: MdNode[]): MdNode[] => [
      node,
      p(text),
      node,
      ["callout", { type: "tip" }, ...inside, p(text), ["template", { slot: "foot" }, ...inside, p(text)]],
      ["blockquote", {}, p("Quote"), ...inside, p(text)],
      ["ul", {}, ["li", {}, p("Item"), ...inside, p(text)], ["li", {}, p("Other")]],
      node,
    ]
    const all = (source: string) => source.replaceAll("Edit me", "Edited")
    expect(await edited(around("Edit me", [node]), all)).toEqual(around("Edited", [node]))
    const [first, ...rest] = around("Edit me", [node])
    expect(await edited([first!, ...rest], change)).toEqual([first!, p("Edited"), ...rest.slice(1)])
  })

  test("leaves the nodes beside a block that is added, moved or taken out, also those Markdown has no text for", async () => {
    const stored = NO_FORM.map(([, node]) => node)
    expect(await edited(stored, (source) => `New\n\n${source}\nLast\n`)).toEqual([p("New"), ...stored, p("Last")])
    const [bold, ...rest] = stored
    expect(await edited(stored, (source) => source.replace("**word** next\n\n", ""))).toEqual(rest)
    expect(await edited(stored, (source) => `${source.replace("**word** next\n\n", "")}\n**word** next\n`)).toEqual([
      ...rest,
      bold!,
    ])
  })

  test("of a text with a bold word keeps the word bold", async () => {
    expect(
      await edited([p(["strong", {}, "word "], "next", ["br", {}])], (source) => source.replace("next", "then")),
    ).toEqual([p(["strong", {}, "word"], " then")])
  })
})
