import { expect, test } from "bun:test"
import type { MdNode, MdRoot } from "hamur/markdown"
import { isHamurError } from "hamur/server"
import { sourceOf } from "../../../admin/merge.ts"
import { readMarkdown } from "./markdown.ts"
import type { AdminBlock } from "./types.ts"

const blocks: AdminBlock[] = [
  { name: "callout", schema: {}, props: ["items", "title", "type"] },
  { name: "wild", schema: {}, props: null },
]
const read = async (markdown: string, ...stored: MdNode[]) => {
  const ast = await readMarkdown(markdown, {
    syntax: {},
    blocks,
    stored: async () => ({ data: {}, body: ["root", {}, ...stored] }),
  })
  return ast.slice(2) as MdNode[]
}
const refused = async (markdown: string, ...stored: MdNode[]) => {
  try {
    return await read(markdown, ...stored)
  } catch (error) {
    if (!isHamurError(error)) throw error
    return [error.status, error.message]
  }
}

test("a source reads back as the document it was written from, components with their props and slots included", async () => {
  const nodes: MdNode[] = [
    ["p", {}, "Hello ", ["strong", {}, "bold"], " ", ["a", { href: "/docs" }, "docs"]],
    ["ul", {}, ["li", {}, "One", ["ul", {}, ["li", {}, "Deep"]]], ["li", {}, "Two"]],
    [
      "callout",
      { type: "tip", items: [{ a: 1 }] },
      ["p", {}, "Inside"],
      ["callout", { type: "note" }, ["p", {}, "Deeper"]],
      ["template", { slot: "footer" }, ["p", {}, "Below"]],
    ],
    ["pre", { language: "md" }, ["code", {}, "<div onclick='x'>\n::callout\n"]],
  ]
  expect(await read(sourceOf(["root", {}, ...nodes] as MdRoot))).toEqual(nodes)
})

test("what a file's Markdown gives another meaning stays text: math, a binding and frontmatter", async () => {
  expect(await read("$x$ costs {{ $doc.price }}")).toEqual([["p", {}, "$x$ costs {{ $doc.price }}"]])
  expect(JSON.stringify(await read("---\ntitle: Kept\n---\n\nText"))).toContain("title: Kept")
})

test("a source that does not parse names its line", async () => {
  expect(await refused('One\n\n::callout{type="tip"}\nText\n')).toEqual([
    422,
    "Line 3: ::callout is not closed; add a line :: after its body",
  ])
  expect(await refused('One\r\n\r\nTwo :callout{:items="x"}')).toEqual([422, 'Line 3: :items="x": not JSON'])
})

test("component props whose YAML aliases make a cycle or expand to too much text are refused with their line", async () => {
  expect(await refused("One\n\n::callout\n---\nitems: &a [*a]\n---\n::")).toEqual([
    422,
    "Line 5: ::callout props have the alias *a, which makes a cycle; the value must be JSON",
  ])
  const lines = Array.from({ length: 30 }, (_, i) => `a${i + 1}: &a${i + 1} [${`*a${i}, `.repeat(10)}]`)
  expect(await refused(`::callout\n---\na0: &a0 [xxxxxxxxxx]\n${lines.join("\n")}\n---\n::`)).toEqual([
    422,
    "Line 6: ::callout props have aliases that can stand for over 1,000,000 characters",
  ])
})

test("what the visual editor does not add is refused with its line", async () => {
  const url = "a path, or a URL of http"
  for (const [markdown, message] of [
    ['One\n\n<div onclick="x()">a</div>', 'Line 3: Raw HTML is not taken: <div onclick="x()">a</div>'],
    ["One\n\n[a](javascript:alert)", `Line 3: A link is ${url}, https, mailto, tel or sms (got "javascript:alert")`],
    ["![a](data:text/html)", `Line 1: An image is ${url} or https (got "data:text/html")`],
    ['[a]{onclick="x()"}', 'Line 1: "onclick" cannot be an attribute of "span"'],
    ["One\n\n::script-tag", "Line 3: ScriptTag is no block of this site:"],
    ['::wild{a="1"}', "Line 1: Wild is no block of this site:"],
    ['One\n\n::callout{type="tip" onclick="x()"}', 'Line 3: "onclick" is not a prop Callout declares'],
  ]) {
    const [status, text] = (await refused(markdown!)) as [number, string]
    expect([status, String(text).slice(0, message!.length)]).toEqual([422, message!])
  }
})

test("HTML within a line is text, as it is for the parser", async () => {
  expect(await read("One <img src=x onerror=x()>")).toEqual([["p", {}, "One <img src=x onerror=x()>"]])
})

test("the document in a prop holds what the body may hold, refused with the place of the prop", async () => {
  const items = (...nodes: MdNode[]) => `::callout{:items='${JSON.stringify(["root", {}, ...nodes])}'}`
  const place = "children[0].props.items.children[0]"
  const link: MdNode = ["p", {}, ["a", { href: "javascript:x" }, "a"]]
  for (const [node, message] of [
    [["html", {}, "<b>x</b>"], `${place}: Raw HTML is not taken: <b>x</b>`],
    [link, `${place}.children[0]: A link is a path`],
    [["p", { onclick: "x()" }, "a"], `${place}: "onclick" cannot be an attribute of "p"`],
    [["wild", {}], `${place}: Wild is no block of this site`],
    [["Script", {}], `${place}: "Script" is not a Markdown element`],
  ] as Array<[MdNode, string]>)
    expect(await refused(items(node))).toEqual([422, expect.stringContaining(message)])
  const stored: MdNode = ["callout", { items: ["root", {}, link] }]
  expect(await read(items(link), stored)).toEqual([stored])
})

test("the work of a source grows with its length", async () => {
  const cpuTime = async (source: string, reads: number) => {
    let best = Infinity
    for (let run = 0; run < 3; run++) {
      const started = process.cpuUsage()
      for (let count = 0; count < reads; count++) await read(source).catch(() => {})
      const { user, system } = process.cpuUsage(started)
      best = Math.min(best, (user + system) / reads)
    }
    return best
  }
  for (const source of [
    (size: number) => `${"[a]{".repeat(size)}}`,
    (size: number) =>
      `${Array.from({ length: size }, (_, index) => `[x${index}]: /a\n`).join("")}\n${"[b]{.c} ".repeat(size)}`,
    (size: number) => `\`\`\`a ${"[".repeat(8 * size)}\n`,
    (size: number) => `${"- ".repeat(8 * size)}a\n${"\n".repeat(8 * size)}`,
  ]) {
    // Eight reads of the small source are as much text as one of the large, so neither is too short to measure.
    const [small, large] = [await cpuTime(source(4_000), 8), await cpuTime(source(32_000), 1)]
    // real clock: how the CPU time grows is the behaviour under test; eight times the source takes 64 times as long when it is not linear
    expect(large / small).toBeLessThan(32)
  }
}, 60_000)

test("what the entry holds already is kept, and nothing beside it", async () => {
  const html: MdNode = ["html", {}, "<div>x</div>\n"]
  const wild: MdNode = ["wild", { a: "1" }]
  const link: MdNode = ["p", {}, ["a", { href: "javascript:old" }, "a"]]
  const source = sourceOf(["root", {}, html, wild, link])
  expect(await read(`${source}\nMore`, html, wild, link)).toEqual([html, wild, link, ["p", {}, "More"]])
  expect(await refused(source.replace('a="1"', 'a="2"'), html, wild, link)).toEqual([
    422,
    expect.stringContaining("Wild"),
  ])
  expect(JSON.stringify(await read("One\n\n<!--more-->\n\nTwo", ["html", {}, "<!--more-->\n"]))).toContain(
    "<!--more-->",
  )
})

test("a source larger than an entry may be is 413", async () => {
  expect(await refused("a".repeat(1_900_001))).toEqual([413, expect.stringContaining("This entry is 1.9 MB")])
})
