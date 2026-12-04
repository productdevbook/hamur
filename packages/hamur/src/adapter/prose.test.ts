import { expect, test } from "bun:test"
import type { MdRoot } from "../markdown/ast.ts"
import { markdownProse } from "./prose.ts"

const AST: MdRoot = [
  "root",
  {},
  ["p", {}, "See ", ["a", { href: "/about", class: "x" }, "about"], ["strong", {}, "s"]],
  ["pre", { language: "ts", filename: "a.ts" }, ["code", {}, "let a;"]],
  ["ul", {}, ["li", { checked: true }, "done"]],
]

test("an element with a Prose<Tag> becomes a component node with its checked attributes; a pre gets code and language", () => {
  const A = () => null
  const Pre = () => null
  const out = markdownProse(AST, { ProseA: A, ProsePre: Pre, ProseLi: A, alert: A }, { rename: { class: "className" } })
  expect(out.value).toEqual([
    "root",
    {},
    ["p", {}, "See ", ["prose:a", { href: "/about", className: "x" }, "about"], ["strong", {}, "s"]],
    ["prose:pre", { code: "let a;", language: "ts", filename: "a.ts" }, ["code", { class: "language-ts" }, "let a;"]],
    ["ul", {}, ["li", { checked: true }, "done"]],
  ])
  expect(Object.keys(out.components).sort()).toEqual(["alert", "prose:a", "prose:li", "prose:pre"])
})

test("without a prose component or a drop the value and components come back as given; drop keeps the children", () => {
  const components = { alert: () => null }
  expect(markdownProse(AST, components)).toEqual({ value: AST, components })
  expect(markdownProse(["p", {}, "x"], {}, { drop: new Set(["p"]) }).value).toEqual(["root", {}, "x"])
})

test("ProsePre's code is the block's source when the highlight hook returned HTML or the tokenizer coloured it", () => {
  const Pre = () => null
  const hooked: MdRoot = [
    "root",
    {},
    ["pre", { language: "ts" }, ["code", {}, ["html", { text: "a < b\n" }, "<b>a &lt; b</b>\n"]]],
  ]
  expect((markdownProse(hooked, { ProsePre: Pre }).value as MdRoot)[2]).toEqual([
    "prose:pre",
    { code: "a < b\n", language: "ts" },
    ["code", { class: "language-ts" }, ["html", { text: "a < b\n" }, "<b>a &lt; b</b>\n"]],
  ])
  const coloured: MdRoot = [
    "root",
    {},
    [
      "pre",
      { language: "ts" },
      ["code", {}, ["span", { class: "line" }, ["span", { class: "tok-keyword" }, "let"]], "\n"],
    ],
  ]
  expect(((markdownProse(coloured, { ProsePre: Pre }).value as MdRoot)[2] as [string, { code: string }])[1].code).toBe(
    "let\n",
  )
})
