import { describe, expect, test } from "bun:test"
import { GraphQLSyntaxError } from "./lexer.ts"
import { parse, parseSchemaCoordinate, parseType, parseValue } from "./parser.ts"

function strip(node: unknown): unknown {
  return JSON.parse(JSON.stringify(node, (key, value) => (key === "loc" ? undefined : value)))
}

function syntaxError(run: () => unknown): GraphQLSyntaxError {
  try {
    run()
  } catch (error) {
    if (error instanceof GraphQLSyntaxError) return error
    throw error
  }
  throw new Error("no syntax error")
}

const fail = (source: string) => syntaxError(() => parse(source))
const definitions = (source: string) => strip(parse(source).definitions) as Array<Record<string, any>>

describe("parse: executable documents", () => {
  test("shorthand query", () => {
    const [operation] = definitions("{ a b: c(x: 1) @d }")
    expect(operation).toMatchObject({ kind: "OperationDefinition", operation: "query", variableDefinitions: [] })
    expect(operation!.selectionSet.selections[1]).toMatchObject({
      kind: "Field",
      alias: { value: "b" },
      name: { value: "c" },
      arguments: [{ name: { value: "x" }, value: { kind: "IntValue", value: "1" } }],
      directives: [{ name: { value: "d" } }],
    })
  })

  test("operation with name, variables, defaults and directives", () => {
    const [operation] = definitions("query Q($a: [Int!]! = [1], $b: String @x) @live { f }")
    expect(operation!.name.value).toBe("Q")
    expect(operation!.variableDefinitions).toHaveLength(2)
    expect(operation!.variableDefinitions[0]).toMatchObject({
      variable: { name: { value: "a" } },
      type: { kind: "NonNullType", type: { kind: "ListType", type: { kind: "NonNullType" } } },
      defaultValue: { kind: "ListValue" },
    })
    expect(operation!.variableDefinitions[1].directives).toHaveLength(1)
    expect(operation!.directives).toHaveLength(1)
  })

  test("mutation and subscription keywords", () => {
    expect(definitions("mutation { a } subscription S { b }").map((d) => d.operation)).toEqual([
      "mutation",
      "subscription",
    ])
  })

  test("descriptions on operations, fragments and variable definitions", () => {
    const [operation, fragment] = definitions('"""Doc""" query Q("The id" $id: ID) { a } "Frag" fragment F on T { a }')
    expect(operation!.description).toMatchObject({ value: "Doc", block: true })
    expect(operation!.variableDefinitions[0].description.value).toBe("The id")
    expect(fragment!.description.value).toBe("Frag")
  })

  test("fragments, spreads and inline fragments", () => {
    const [query, fragment] = definitions("{ ...F ... on T @a { x } ... @b { y } } fragment F on T { z }")
    expect(query!.selectionSet.selections.map((s: any) => s.kind)).toEqual([
      "FragmentSpread",
      "InlineFragment",
      "InlineFragment",
    ])
    expect(query!.selectionSet.selections[2].typeCondition).toBeUndefined()
    expect(fragment).toMatchObject({
      kind: "FragmentDefinition",
      name: { value: "F" },
      typeCondition: { name: { value: "T" } },
    })
  })

  test("a fragment cannot be named on", () => {
    expect(fail("fragment on on T { a }").message).toBe('Syntax Error: Unexpected Name "on".')
    expect(fail("{ ...on }").message).toContain("Expected Name")
  })

  test("values", () => {
    const [operation] = definitions(
      '{ f(a: $v, b: 1, c: 1.5, d: "s", e: """b""", g: true, h: null, i: ENUM, j: [1, 2], k: {x: 1, y: [2]}) }',
    )
    const values = operation!.selectionSet.selections[0].arguments.map((arg: any) => arg.value.kind)
    expect(values).toEqual([
      "Variable",
      "IntValue",
      "FloatValue",
      "StringValue",
      "StringValue",
      "BooleanValue",
      "NullValue",
      "EnumValue",
      "ListValue",
      "ObjectValue",
    ])
  })

  test("a variable in a constant position is rejected", () => {
    expect(fail("query ($a: Int = $b) { a }").message).toBe('Syntax Error: Unexpected variable "$b" in constant value.')
  })
})

describe("parse: locations", () => {
  test("nodes carry offsets, line and column", () => {
    const document = parse("type A {\n  b: Int\n}")
    const field = (document.definitions[0] as any).fields[0]
    expect(field.loc).toEqual({ start: 11, end: 17, line: 2, column: 3 })
    expect(document.definitions[0]!.loc).toMatchObject({ start: 0, end: 19, line: 1, column: 1 })
  })

  test("a described definition starts at its description", () => {
    const definition = parse('\n"""d"""\ntype A { b: Int }').definitions[0]!
    expect([definition.loc.line, definition.loc.column]).toEqual([2, 1])
  })
})

describe("parse: type system definitions", () => {
  test("schema", () => {
    const [schema] = definitions('"s" schema @d { query: Q mutation: M }')
    expect(schema).toMatchObject({ kind: "SchemaDefinition", description: { value: "s" } })
    expect(schema!.operationTypes.map((o: any) => [o.operation, o.type.name.value])).toEqual([
      ["query", "Q"],
      ["mutation", "M"],
    ])
  })

  test("scalar, object, interface, union, enum, input", () => {
    const result = definitions(`
      scalar S @specifiedBy(url: "u")
      type O implements A & B @d { f(a: Int = 1 @x, "doc" b: [S!]): String! @deprecated(reason: "no") }
      interface I implements A { f: Int }
      union U @d = | A | B
      enum E { A "doc" B @deprecated }
      input N @oneOf { a: Int = 1 b: [Int] = [1] }
    `)
    expect(result.map((d) => d.kind)).toEqual([
      "ScalarTypeDefinition",
      "ObjectTypeDefinition",
      "InterfaceTypeDefinition",
      "UnionTypeDefinition",
      "EnumTypeDefinition",
      "InputObjectTypeDefinition",
    ])
    expect(result[1]!.interfaces.map((i: any) => i.name.value)).toEqual(["A", "B"])
    expect(result[1]!.fields[0].arguments[1].description.value).toBe("doc")
    expect(result[2]!.interfaces).toHaveLength(1)
    expect(result[3]!.types.map((t: any) => t.name.value)).toEqual(["A", "B"])
    expect(result[4]!.values.map((v: any) => v.name.value)).toEqual(["A", "B"])
  })

  test("an implements list with a leading ampersand", () => {
    expect((definitions("type O implements & A & B { f: Int }")[0] as any).interfaces).toHaveLength(2)
  })

  test("types without a body are syntactically valid", () => {
    expect(definitions("type A interface B enum C input D union E").map((d) => d.kind)).toHaveLength(5)
  })

  test("directive definitions", () => {
    const [directive] = definitions(
      '"d" directive @example(a: Int = 1, b: [String!]) repeatable on | FIELD_DEFINITION | OBJECT',
    )
    expect(directive).toMatchObject({ kind: "DirectiveDefinition", repeatable: true, name: { value: "example" } })
    expect(directive!.locations.map((l: any) => l.value)).toEqual(["FIELD_DEFINITION", "OBJECT"])
    expect(directive!.arguments).toHaveLength(2)
  })

  test("an unknown directive location is rejected", () => {
    expect(fail("directive @a on NOWHERE").message).toBe('Syntax Error: Unexpected Name "NOWHERE".')
  })

  test("empty braces are rejected", () => {
    expect(fail("type A { }").message).toBe('Syntax Error: Expected Name, found "}".')
    expect(fail("enum A { }").message).toBe('Syntax Error: Expected Name, found "}".')
    expect(fail("type A { f(): Int }").message).toBe('Syntax Error: Expected Name, found ")".')
  })

  test("enum values cannot be true, false or null", () => {
    expect(fail("enum A { true }").message).toBe(
      'Syntax Error: Name "true" is reserved and cannot be used for an enum value.',
    )
    expect(fail("enum A { null }").message).toContain("reserved")
  })

  test("a description before an extension is rejected", () => {
    expect(fail('"d" extend type A @x').message).toContain("descriptions cannot be used on extensions")
  })
})

describe("parse: extensions", () => {
  test("every kind", () => {
    const result = definitions(`
      extend schema @d { subscription: S }
      extend scalar S @d
      extend type O implements A @d { g: Int }
      extend interface I { g: Int }
      extend union U = C
      extend enum E { C }
      extend input N { c: Int }
    `)
    expect(result.map((d) => d.kind)).toEqual([
      "SchemaExtension",
      "ScalarTypeExtension",
      "ObjectTypeExtension",
      "InterfaceTypeExtension",
      "UnionTypeExtension",
      "EnumTypeExtension",
      "InputObjectTypeExtension",
    ])
  })

  test("an extension must add something", () => {
    for (const source of [
      "extend schema",
      "extend scalar S",
      "extend type O",
      "extend interface I",
      "extend union U",
      "extend enum E",
      "extend input N",
    ]) {
      expect(fail(source).message).toBe("Syntax Error: Unexpected <EOF>.")
    }
  })

  test("extend directive needs a directive after it", () => {
    expect(fail("extend directive @a").message).toBe("Syntax Error: Unexpected <EOF>.")
    expect(definitions("extend directive @a @b(x: 1)")[0]).toMatchObject({
      kind: "DirectiveExtension",
      name: { value: "a" },
      directives: [{ name: { value: "b" } }],
    })
  })

  test("a directive definition carries directives before repeatable", () => {
    expect(
      definitions('directive @a(x: Int) @deprecated(reason: "no") repeatable on DIRECTIVE_DEFINITION')[0],
    ).toMatchObject({
      kind: "DirectiveDefinition",
      repeatable: true,
      directives: [{ name: { value: "deprecated" } }],
      locations: [{ value: "DIRECTIVE_DEFINITION" }],
    })
  })

  test("empty selection sets parse everywhere a selection set does", () => {
    for (const source of [
      "{ human {} }",
      "query {}",
      "{ ... on Human {} }",
      "fragment f on Human {}",
      "mutation Q {}",
    ]) {
      expect(() => parse(source)).not.toThrow()
    }
    const [operation] = definitions("{ human {} }")
    expect(operation!.selectionSet.selections[0].selectionSet.selections).toEqual([])
  })

  test("an unclosed selection set is a syntax error at the end of the document", () => {
    const error = fail("{ human {")
    expect(error.message).toBe("Syntax Error: Expected Name, found <EOF>.")
    expect([error.line, error.column]).toEqual([1, 10])
  })

  test("an unknown extension", () => {
    expect(fail("extend query").message).toBe('Syntax Error: Unexpected Name "query".')
  })
})

describe("parse: errors", () => {
  test("syntax error message and position", () => {
    const error = fail("type Post {\n  a: Int\n  }}")
    expect(error.message).toBe('Syntax Error: Unexpected "}".')
    expect([error.line, error.column]).toEqual([3, 4])
  })

  test("the build error example", () => {
    const error = fail("type A {\n  a: Int\n}\ntype B {\n  }\n")
    expect(error.message).toBe('Syntax Error: Expected Name, found "}".')
    expect([error.line, error.column]).toEqual([5, 3])
  })

  test("an empty document", () => {
    expect(fail("").message).toBe("Syntax Error: Unexpected <EOF>.")
    expect(fail("# only a comment").message).toBe("Syntax Error: Unexpected <EOF>.")
  })

  test("a description before something that takes none", () => {
    expect(fail('"d" { a }').message).toBe('Syntax Error: Unexpected "{".')
  })

  test("unexpected tokens", () => {
    expect(fail("}").message).toBe('Syntax Error: Unexpected "}".')
    expect(fail("foo").message).toBe('Syntax Error: Unexpected Name "foo".')
    expect(fail("{ a(b) }").message).toBe('Syntax Error: Expected ":", found ")".')
    expect(fail("{ a(b: ) }").message).toBe('Syntax Error: Unexpected ")".')
  })

  test("lexer errors surface as syntax errors", () => {
    expect(fail("{ a(b: 01) }").message).toContain("Invalid number")
  })

  test("the token limit", () => {
    expect(() => parse("{ a b c }", { maxTokens: 4 })).toThrow("Document contains more than 4 tokens")
    expect(parse("{ a b c }", { maxTokens: 5 }).definitions).toHaveLength(1)
  })

  test("very deep nesting fails instead of overflowing the stack", () => {
    const error = fail(`{ a ${"{ a ".repeat(2000)}`)
    expect(error.message).toBe("Syntax Error: Document is nested too deeply. Parsing aborted.")
    expect(syntaxError(() => parseValue("[".repeat(2000))).message).toContain("nested too deeply")
  })
})

describe("parseValue and parseType", () => {
  test("a value", () => {
    expect(strip(parseValue("{a: [1, $b]}"))).toMatchObject({ kind: "ObjectValue" })
  })

  test("trailing input is rejected", () => {
    expect(syntaxError(() => parseValue("1 2")).message).toBe('Syntax Error: Expected "<EOF>", found Int "2".')
  })

  test("a type", () => {
    expect(strip(parseType("[Int!]!"))).toEqual({
      kind: "NonNullType",
      type: {
        kind: "ListType",
        type: { kind: "NonNullType", type: { kind: "NamedType", name: { kind: "Name", value: "Int" } } },
      },
    })
    expect(syntaxError(() => parseType("[Int")).message).toBe('Syntax Error: Expected "]", found <EOF>.')
    expect(syntaxError(() => parseType("Int!!")).message).toContain("Expected")
  })
})

describe("parseSchemaCoordinate", () => {
  test.each([
    ["Post", { kind: "TypeCoordinate", name: "Post" }],
    ["Post.title", { kind: "MemberCoordinate", name: "Post", memberName: "title" }],
    [
      "Post.title(first:)",
      { kind: "ArgumentCoordinate", name: "Post", fieldName: "title", fieldArgumentName: "first" },
    ],
    ["@include", { kind: "DirectiveCoordinate", name: "include" }],
    ["@include(if:)", { kind: "DirectiveArgumentCoordinate", name: "include", argumentName: "if" }],
  ] as const)("%s", (source, expected) => {
    const node = parseSchemaCoordinate(source) as any
    expect(node.kind).toBe(expected.kind)
    expect(node.name.value).toBe(expected.name)
    if ("memberName" in expected) expect(node.memberName.value).toBe(expected.memberName)
    if ("fieldName" in expected)
      expect([node.fieldName.value, node.fieldArgumentName.value]).toEqual([
        expected.fieldName,
        expected.fieldArgumentName,
      ])
    if ("argumentName" in expected) expect(node.argumentName.value).toBe(expected.argumentName)
  })

  test.each(["", "Post.", ".title", "Post.title(first)", "Post.title.x", "@", "Post(first:)", "Post title"])(
    "%j is invalid",
    (source) => {
      expect(() => parseSchemaCoordinate(source)).toThrow(GraphQLSyntaxError)
    },
  )
})
