import { expect, spyOn, test } from "bun:test"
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
  expect(nodes("*a\\*b* **c\\**d** *e\\\\*")).toEqual([
    ["p", {}, ["em", {}, "a*b"], " ", ["strong", {}, "c**d"], " ", ["em", {}, "e\\"]],
  ])
  expect(nodes("![photo](https://b.test/a.png) [b](https://b.test/)")).toEqual([
    ["p", {}, "![photo](https://b.test/a.png) ", link("https://b.test/", "b")],
  ])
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

test("a link shows no address but its own, however the label spells it, and no label nobody sees", () => {
  const href = "https://evil.test/"
  for (const label of [
    "paypal*.*com",
    "paypal**.com**",
    "банк.рф",
    "bank\u200d.test",
    "bank\u2060.test",
    "bank\uff0etest",
    "\u200d",
  ])
    expect([label, nodes(`[${label}](${href})`)]).toEqual([label, [["p", {}, link(href, href)]]])
  expect(nodes(`[Read this. Now](${href})`)).toEqual([["p", {}, link(href, "Read this. Now")]])
})

test("a text loses what nobody sees, but for what joins letters and emoji", () => {
  const family = "\u{1f468}\u200d\u{1f469} \u2764\ufe0f\u200d\u{1f525}"
  expect(nodes(`a\u200b\u2060\u00ad\ufeff\u3164\u{e0041}b ${family} c${"\u200d".repeat(9)}`)).toEqual([
    ["p", {}, `ab ${family} c\u200d\u200d`],
  ])
  expect(commentBody("\u200d\ufe0f\u3164")).toBeUndefined()
})

test("emphasis is 4 deep, and a text made to take long is read in steps of its length", () => {
  const depth = (list: CommentNode[]): number =>
    Math.max(0, ...list.map((node) => (typeof node === "string" ? 0 : 1 + depth(node.slice(2) as CommentNode[]))))
  let deep = "x"
  for (let at = 0; at < 20; at++) deep = at % 2 ? `**a ${deep} b**` : `*a ${deep} b*`
  expect(depth(nodes(deep))).toBeLessThanOrEqual(5)
  const { indexOf } = String.prototype
  let steps = 0
  const spy = spyOn(String.prototype, "indexOf").mockImplementation(function (this: string, mark, from = 0) {
    const at = indexOf.call(this, mark, from)
    steps += (at === -1 ? this.length : at) - from + 1
    return at
  })
  const taken: Array<[string, number]> = []
  try {
    for (const part of ["*a ", "**a ", "**a *b ", "*", "*a* ", "*a **b* ", "\\**a ", "[*a ", "https://*"]) {
      const text = part.repeat(4000 / part.length)
      steps = 0
      commentBody(text)
      taken.push([part, steps / text.length])
    }
  } finally {
    spy.mockRestore()
  }
  for (const [part, each] of taken) expect(each, part).toBeLessThan(12)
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
  expect(commentName(`Z${"\u0301".repeat(50)}`)).toBe(`Z${"\u0301".repeat(4)}`.normalize("NFC"))
  expect(commentName("李")).toBe("李")
  for (const ada of ["A\u200bda", "Ada\u2060", "A\u00adda", "\ufeffAda", "Ada\u{e0041}", "A\u200dda", "Ada \u200b "])
    expect(commentName(ada)).toBe("Ada")
  expect(commentName("Jose\u0301")).toBe("Jos\u00e9")
  for (const none of ["", " ", "?!", "\u200b", "\u3164", "\u115f\u1160"]) expect(commentName(none)).toBeUndefined()
})
