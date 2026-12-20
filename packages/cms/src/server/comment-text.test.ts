import { expect, test } from "bun:test"
import type { CommentNode } from "../comments.ts"
import { commentBody, commentName, commentNodes, commentSource } from "./comment-text.ts"

const nodes = (text: string) => commentBody(text)!.slice(2) as CommentNode[]
const link = (href: string, ...label: CommentNode[]): CommentNode => ["a", { href, rel: "nofollow ugc" }, ...label]

test("a comment is paragraphs, line breaks, emphasis and links, and the rest stays the text it is", () => {
  expect(nodes("One\r\ntwo\n\n\n **three** *four* ")).toEqual([
    ["p", {}, "One", ["br", {}], "two"],
    ["p", {}, ["strong", {}, "three"], " ", ["em", {}, "four"]],
  ])
  expect(nodes("# Title\n- 2 * 3 * 4 <b>x</b> ![a](/x.png) `code`")).toEqual([
    ["p", {}, "# Title", ["br", {}], "- 2 * 3 * 4 <b>x</b> ![a](/x.png) `code`"],
  ])
  expect(nodes("\\*not\\* ***both***")).toEqual([["p", {}, "*not* ", ["strong", {}, ["em", {}, "both"]]]])
  expect(commentBody(" \n\u200b\u202e\n")).toBeUndefined()
})

test("a link opens http and https alone, is marked as a visitor's, and its label names no other address", () => {
  expect(nodes("See https://b.test/a(b). (https://c.test/)")).toEqual([
    [
      "p",
      {},
      "See ",
      link("https://b.test/a(b)", "https://b.test/a(b)"),
      ". (",
      link("https://c.test/", "https://c.test/"),
      ")",
    ],
  ])
  expect(nodes("[my *site*](https://b.test/x)")).toEqual([
    ["p", {}, link("https://b.test/x", "my ", ["em", {}, "site"])],
  ])
  expect(nodes("[https://bank.test](https://evil.test/) [bank.test](https://evil.test/)")).toEqual([
    ["p", {}, link("https://evil.test/", "https://evil.test/"), " ", link("https://evil.test/", "https://evil.test/")],
  ])
  for (const text of [
    "[x](javascript:alert(1))",
    "javascript:alert(1)",
    "[x](//b.test)",
    "https://bank.test@evil.test/",
  ])
    expect(nodes(text)).toEqual([["p", {}, text]])
})

test("emphasis is 4 deep, and a text made to take long is read at once", () => {
  const depth = (list: CommentNode[]): number =>
    Math.max(0, ...list.map((node) => (typeof node === "string" ? 0 : 1 + depth(node.slice(2) as CommentNode[]))))
  let deep = "x"
  for (let at = 0; at < 20; at++) deep = at % 2 ? `**a ${deep} b**` : `*a ${deep} b*`
  expect(depth(nodes(deep))).toBeLessThanOrEqual(5)
  const from = performance.now()
  for (const text of [
    "*a ".repeat(1600),
    "**".repeat(2500),
    "[".repeat(5000),
    "https://".repeat(600),
    "*a* ".repeat(1200),
  ])
    commentBody(text)
  // real clock: how long a hostile text takes is the behaviour under test
  expect(performance.now() - from).toBeLessThan(2000)
})

test("a stored body shows no element and no attribute a comment does not have", () => {
  expect(
    commentNodes([
      "root",
      {},
      ["p", { onclick: "x()", style: "y" }, "a", ["img", { src: "x" }], ["script", {}, "b"]],
      ["a", { href: "javascript:x()" }, "c"],
      ["a", { href: "https://b.test/", target: "_blank", rel: "" }, "d"],
      7,
    ]),
  ).toEqual([["p", {}, "a", "b"], "c", link("https://b.test/", "d")])
  for (const body of [null, "x", {}, []]) expect(commentNodes(body)).toEqual([])
})

test("the source of a comment is what its writer sent, with each address whole", () => {
  const text = "One **two *three***\nfour\n\n[five](https://b.test/x) https://c.test/"
  expect(commentSource(nodes(text))).toBe(text)
})

test("a name is one line with a letter or a digit and turns no text around", () => {
  expect(commentName(" Ada \n Lovelace\u202e\u2067 ")).toBe("Ada Lovelace")
  expect(commentName(`Z${"\u0301".repeat(50)}`)).toBe(`Z${"\u0301".repeat(4)}`)
  expect(commentName("李")).toBe("李")
  for (const none of ["", " ", "?!", "\u200b"]) expect(commentName(none)).toBeUndefined()
})
