import { describe, expect, test } from "bun:test"
import { parse, parseType, parseValue } from "./parser.ts"
import { print } from "./printer.ts"

describe("print", () => {
  test("a shorthand query stays a selection set", () => {
    expect(print(parse("{ a b: c(x: 1) @d }"))).toBe("{\n  a\n  b: c(x: 1) @d\n}")
  })

  test("an empty selection set prints as {}", () => {
    expect(print(parse("{ human {} }"))).toBe("{\n  human {}\n}")
    expect(print(parse("query {}"))).toBe("{}")
    expect(print(parse("mutation M { ... on T {} }"))).toBe("mutation M {\n  ... on T {}\n}")
    expect(print(parse("fragment F on T {}"))).toBe("fragment F on T {}")
  })

  test("operations with names, variables, defaults, directives and descriptions", () => {
    const source = `"""Doc""" query Q("The id" $id: ID! = "1", $list: [Int!] = [1, 2] @x) @live { post(id: $id) { title } }`
    expect(print(parse(source))).toBe(
      '"Doc"\nquery Q("The id" $id: ID! = "1", $list: [Int!] = [1, 2] @x) @live {\n  post(id: $id) {\n    title\n  }\n}',
    )
    expect(print(parse("mutation { a }"))).toBe("mutation {\n  a\n}")
    expect(print(parse("query ($a: Int) { a(v: $a) }"))).toBe("query ($a: Int) {\n  a(v: $a)\n}")
  })

  test("fragments, spreads and inline fragments", () => {
    const source = "query Q { ...F ... on T @a { x } ... @b { y } } fragment F on T @c { z }"
    expect(print(parse(source))).toBe(
      "query Q {\n  ...F\n  ... on T @a {\n    x\n  }\n  ... @b {\n    y\n  }\n}\n\nfragment F on T @c {\n  z\n}",
    )
  })

  test("values: block strings are quoted, escapes are canonical, objects are spaced", () => {
    expect(print(parseValue('"""a\n  "b"\n"""'))).toBe('"a\\n\\"b\\""')
    expect(print(parseValue('"tab\\t\\u0001\\u00e9"'))).toBe('"tab\\t\\u0001é"')
    expect(print(parseValue("{a: 1, b: [true, null, ENUM, 1.5e3], c: {}}"))).toBe(
      "{ a: 1, b: [true, null, ENUM, 1.5e3], c: {} }",
    )
    expect(print(parseType("[[Int!]]!"))).toBe("[[Int!]]!")
  })

  test("the printed form parses to the same document and prints the same again", () => {
    const source = 'query Q($v: In = {a: "x"}) { a: f(v: $v, n: -1) @include(if: true) { ... on T { b } } }'
    const once = print(parse(source))
    expect(print(parse(once))).toBe(once)
  })

  test("comments and whitespace do not change the text", () => {
    expect(print(parse("query Q {\n  # note\n  a ,, b\n}"))).toBe(print(parse("query Q { a b }")))
  })

  test("a type-system definition is refused", () => {
    expect(() => print(parse("type T { a: Int }"))).toThrow("ObjectTypeDefinition is not an executable definition")
  })
})
