import { expect, test } from "bun:test"
import type { MdNode, MdRoot } from "./ast.ts"
import { storedDocument, withoutHeadingLinks } from "./document.ts"
import { parseMarkdown } from "./parse.ts"

const SOURCE = "First [link](https://b.test/).\n\n## A *part*\n\nWords.\n\n### Deep\n\n## A part\n"

test.each([undefined, "prepend", "wrap"] as const)(
  "storedDocument gives the parsed document of its AST, heading links %s",
  async (headingLinks) => {
    const options = { externalLinks: {}, ...(headingLinks ? { headingLinks } : {}) }
    const { ast, title, description, excerpt, headings, toc, text, readingTime } = await parseMarkdown(SOURCE, options)
    const parsed = { ast, title, description, excerpt, headings, toc, text, readingTime }
    const stored = (await parseMarkdown(SOURCE)).ast
    const before = structuredClone(stored)
    expect(storedDocument(stored, options)).toEqual(parsed)
    expect(stored).toEqual(before)
    expect(storedDocument(ast, options)).toEqual(parsed)
  },
)

test("withoutHeadingLinks takes out the links of headingLinks and no link of the author", async () => {
  const { ast } = await parseMarkdown(SOURCE)
  for (const headingLinks of ["prepend", "wrap"] as const)
    expect(withoutHeadingLinks((await parseMarkdown(SOURCE, { headingLinks })).ast)).toEqual(ast)
  const own: MdRoot = ["root", {}, ["h2", { id: "a" }, ["a", { href: "#b" }, "A"]]]
  expect(withoutHeadingLinks(own)).toEqual(own)
})

test("a link an author wrote in a heading to the heading itself stays, whatever it looks like", async () => {
  const { ast } = await parseMarkdown('## [A](#a "Keep")\n\n## [B](#b)\n')
  const anchor: MdNode = [
    "h2",
    { id: "c" },
    ["a", { class: "heading-anchor", href: "#c", "aria-hidden": "true" }, "#"],
    "C",
  ]
  ast.push(anchor)
  expect(ast.slice(2)).toEqual([
    ["h2", { id: "a" }, ["a", { href: "#a", title: "Keep" }, "A"]],
    ["h2", { id: "b" }, ["a", { href: "#b" }, "B"]],
    anchor,
  ])
  expect(withoutHeadingLinks(ast)).toEqual(ast)
  ast.pop()
  for (const headingLinks of ["prepend", "wrap"] as const) {
    const linked = storedDocument(ast, { headingLinks }).ast
    expect(linked).not.toEqual(ast)
    expect(withoutHeadingLinks(JSON.parse(JSON.stringify(linked)))).toEqual(ast)
  }
})

test("storedDocument passes over what is no node", () => {
  const odd = [null, 3, ["h2"], ["p", null, "x"], ["h2", {}, "Part", null]] as unknown as MdNode[]
  expect(storedDocument(["root", {}, ...odd])).toMatchObject({
    headings: [{ depth: 2, id: "part", text: "Part" }],
    text: "Part",
  })
})
