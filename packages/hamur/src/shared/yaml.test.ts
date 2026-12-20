import { describe, expect, test } from "bun:test"
import { copiesIn, readYaml, untrustedYaml } from "./yaml.ts"

const range = (length: number) => Array.from({ length }, (_, index) => index)
/** `a0` is a list of ten, and each of the others ten times the one before. */
const levels = (count: number, alias = (index: number) => `*a${index}`, anchor = (index: number) => `&a${index}`) => [
  `a0: ${anchor(0)} [x,x,x,x,x,x,x,x,x,x]`,
  ...range(count).map(
    (i) =>
      `a${i + 1}: ${anchor(i + 1)} [${range(10)
        .map(() => alias(i))
        .join(", ")}]`,
  ),
]
const bomb = levels(9).join("\n")
const asKeys = [...levels(5), "c:", ...range(9).map(() => "- ? *a5\n  : 1")]
const keys = (count: number) => range(count).map((index) => `k${index}: 1`)

const refused: Array<[name: string, text: string]> = [
  ["aliases to aliases", bomb],
  ["aliases to one long string", `a: &a "${"x".repeat(50_000)}"\nb: [${"*a, ".repeat(500)}]`],
  [
    "anchors inside anchors, each doubling",
    `${range(40).reduce((text, i) => `&a${i + 1} [${text}, *a${i}]`, "&a0 [x]")}`,
  ],
  ["a list that is a key", asKeys.join("\n")],
  [
    "a list that is a key, under a key written again",
    `b:\n${asKeys.map((line) => `  ${line.replace("\n", "\n  ")}`).join("\n")}\nb: 1`,
  ],
  ["merges under a key written again", `a: &a {${keys(2000).join(", ")}}\nb: [${"{<<: *a}, ".repeat(500)}]\nb: 1`],
  ["merges with an escaped <<", `a: &a {${keys(2000).join(", ")}}\nb: [${'{"<\\\n  \\\n  <": *a}, '.repeat(500)}]`],
  ["CRLF lines", bomb.replaceAll("\n", "\r\n")],
  ["lines that end with CR", bomb.replaceAll("\n", "\r")],
  ["tabs before the aliases", bomb.replaceAll(", ", ",\t")],
  ["flow style on one line", `{${levels(9).join(", ")}}`],
  [
    "flow style without a space",
    `{${levels(9)
      .join(",")
      .replace(/a(\d): /g, '"a$1":')
      .replaceAll(", ", ",")}}`,
  ],
  ["quoted keys", bomb.replace(/^(a\d):/gm, '"$1":')],
  ["keys with \\u escapes", bomb.replace(/^a(\d):/gm, '"\\u0061$1":')],
  [
    "tags before the aliases",
    levels(
      9,
      (i) => `!!seq *a${i}`,
      (i) => `!!seq &a${i}`,
    ).join("\n"),
  ],
  ["tags after the anchors", levels(9, undefined, (i) => `&a${i} !!seq`).join("\n")],
  ["comments between", bomb.replaceAll("\n", " # it's \"one\n")],
  ["after a block scalar", `t: |\n  text\n${bomb}`],
  ["after another document", `a: 1\n---\n${bomb}`],
  ["names of other scripts", bomb.replace(/([&*])a/g, "$1\u00e9")],
  ["names that start with a colon or a star", bomb.replace(/([&*])a/g, "$1*:")],
  ["after a byte order mark", `\ufeff${bomb}`],
]

describe("an untrusted text is refused before it is parsed", () => {
  test.each(refused)("%s", (_name, text) => {
    const read = readYaml(
      text,
      () => {
        throw new Error("it was parsed")
      },
      untrustedYaml(),
    )
    expect(read).toEqual({
      flaw: "aliases that can stand for over 1,000,000 characters",
      line: expect.any(Number),
    })
  })

  test("small blocks that share a room, once it is full", () => {
    const text = asKeys.slice(0, 3).join("\n")
    const trust = untrustedYaml()
    let parsed = 0
    const read = () => readYaml(text, () => ++parsed, trust).flaw
    expect(
      range(20)
        .map(read)
        .filter((flaw) => flaw !== undefined).length,
    ).toBe(20 - parsed)
    expect(parsed).toBeGreaterThan(0)
    expect(parsed * text.length * copiesIn(text).copies).toBeLessThanOrEqual(1_000_000)
  })
})

test("a run of colons, emphasis, entities and AT&T are no aliases", () => {
  for (const text of [
    `a: 1 # &${":".repeat(100_000)}x`,
    `a: 1 # *a ${"&:".repeat(100_000)}x`,
    `t: "${"**bold** *one* AT&T &nbsp; https://a.example/?b=1&c=2 ".repeat(5000)}"`,
  ])
    expect(copiesIn(text)).toEqual({ copies: 1 })
})

test("no value is longer than the text times its copies", () => {
  let nested = "&a0 [x]"
  for (let count = 1; count < 14; count++) {
    nested = `&a${count} [${nested}, *a${count - 1}]`
    const value = JSON.stringify(Bun.YAML.parse(nested)).replaceAll('"', "")
    expect(value.length).toBeLessThanOrEqual(nested.length * copiesIn(nested).copies)
    expect(value.split("x")).toHaveLength(2 ** count + 1)
  }
  for (const count of [1, 2, 3]) {
    const text = levels(count).join("\n")
    const value = JSON.stringify(Bun.YAML.parse(text))
    expect(value.length).toBeLessThanOrEqual(text.length * copiesIn(text).copies)
  }
})

test("a file of the app may hold what an untrusted text may not, but no cycle and nothing enormous", () => {
  const parse = (text: string) => Bun.YAML.parse(text)
  const text = `a: &a {${keys(100).join(", ")}}\nb: [${"{ <<: *a }, ".repeat(2000)}]`
  expect(readYaml(text, parse, "app").flaw).toBeUndefined()
  expect(readYaml(text, parse, untrustedYaml())).toMatchObject({ line: 2 })
  expect(readYaml(levels(5).join("\n"), parse, "app").flaw).toBeUndefined()
  expect(readYaml(`a: &a "${"x".repeat(60_000)}"\nb: [${"*a, ".repeat(2000)}]`, parse, "app")).toEqual({
    flaw: "aliases that can stand for over 100,000,000 characters",
    line: 2,
  })
  for (const trust of ["app", untrustedYaml()] as const)
    expect(readYaml("t: 1\na: &a [*a]", parse, trust)).toEqual({
      flaw: "the alias *a, which makes a cycle; the value must be JSON",
      line: 2,
    })
})
