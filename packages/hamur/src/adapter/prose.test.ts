import { expect, test } from "bun:test"
import type { MdNode, MdRoot } from "../markdown/ast.ts"
import { markdownProse, styleObject } from "./prose.ts"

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

test("a prose component gets no children from a prop and no prop from a slot, which would pass the attribute checks", () => {
  const ast: MdRoot = [
    "root",
    {},
    ["p", { children: "<img src=x onerror=alert(1)>" }],
    ["a", { href: "/x" }, ["template", { slot: "href" }, "javascript:alert(1)"]],
  ]
  const Prose = () => null
  expect(markdownProse(ast, { ProseP: Prose, ProseA: Prose }).value).toEqual([
    "root",
    {},
    ["prose:p", {}],
    ["prose:a", { href: "/x" }, "javascript:alert(1)"],
  ])
})

test("a slot is the direct child of a component as it was written: none reaches an element, nor a component through a dropped element", () => {
  const slot = (name: string, ...children: MdNode[]): MdNode => ["template", { slot: name }, ...children]
  const components = { ProseP: () => null, ProseA: () => null, callout: () => null }
  const value = (node: MdNode, drop?: string) =>
    (markdownProse(["root", {}, node], components, { drop: new Set(drop ? [drop] : []) }).value as MdRoot).slice(2)
  expect(value(["p", {}, ["template", {}, slot("onmouseover", "x")], slot("id", slot("href", "y"))])).toEqual([
    ["prose:p", {}, "x", "y"],
  ])
  const callout: MdNode = ["callout", { type: "tip" }, ["p", {}, slot("type", "x")], slot("side", ["p", {}, "z"])]
  expect(value(callout, "p")).toEqual([["callout", { type: "tip" }, "x", slot("side", "z")]])
  expect(value(["p", {}, ["callout", {}, slot("title", "t")]], "callout")).toEqual([["prose:p", {}, "t"]])
})

test("a prose key in the value is its content, and what is no node is left out", () => {
  const A = () => null
  const code = ["pre", {}, ["code", {}, ["html", null], ["html"], "let a"]]
  expect(markdownProse(code as never, { ProsePre: A }).value).toEqual([
    "root",
    {},
    ["prose:pre", { code: "let a" }, ["code", {}, "let a"]],
  ])
  const value = [
    "root",
    {},
    ["prose:a", { href: "javascript:x", onclick: "x" }, "t"],
    null,
    ["a", [], "u"],
    ["a", {}, 1],
  ]
  expect(markdownProse(value as never, { ProseA: A }).value).toEqual(["root", {}, "t", ["prose:a", {}]])
  expect(markdownProse(["root", [], ["a", {}, "x"]] as never, { ProseA: A }).value).toEqual(["root", {}])
})

test("ProsePre gets the pre's class and, only where html nodes are written, its style, in the form the library takes", () => {
  const Pre = () => null
  const root: MdRoot = [
    "root",
    {},
    [
      "pre",
      { language: "ts", class: "shiki", style: "color:red;--a:b", tabindex: "0", onclick: "x" },
      ["code", {}, ["html", { text: "a\n" }, "<b>a</b>\n"]],
    ],
  ]
  const given = { rename: { class: "className" }, style: styleObject }
  expect((markdownProse(root, { ProsePre: Pre }, { html: true }).value as MdRoot)[2]).toEqual([
    "prose:pre",
    { class: "shiki", style: "color:red;--a:b", tabindex: "0", code: "a\n", language: "ts" },
    ["code", { class: "language-ts" }, ["html", { text: "a\n" }, "<b>a</b>\n"]],
  ])
  expect((markdownProse(root, { ProsePre: Pre }, { ...given, html: true }).value as MdRoot)[2]).toEqual([
    "prose:pre",
    { className: "shiki", style: { color: "red", "--a": "b" }, tabindex: "0", code: "a\n", language: "ts" },
    ["code", { class: "language-ts" }, ["html", { text: "a\n" }, "<b>a</b>\n"]],
  ])
  expect(
    ((markdownProse(root, { ProsePre: Pre }, given).value as MdRoot)[2] as [string, Record<string, unknown>])[1],
  ).toEqual({
    className: "shiki",
    tabindex: "0",
    code: "a\n",
    language: "ts",
  })
})

test("styleObject camel-cases names, keeps custom properties and values, and skips what is no declaration", () => {
  expect(styleObject("background-color:#fff; --Shiki-dark : #000;-webkit-line-clamp:2;-ms-x:1;;bad;color:")).toEqual({
    backgroundColor: "#fff",
    "--Shiki-dark": "#000",
    WebkitLineClamp: "2",
    msX: "1",
  })
})
