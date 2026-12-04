import { describe, expect, test } from "bun:test"
import { parse } from "./parser.ts"
import { buildSchema } from "./schema.ts"
import { rules, validate } from "./validate.ts"

const schema = buildSchema([
  {
    file: "schema.graphql",
    document: parse(`
      type Query { post(id: ID!): Post posts: [Post!]! }
      type Post { title: String! author: User! }
      type User { name: String! }
      enum Sort { NEW OLD }
    `),
  },
]).schema!

describe("validate", () => {
  test("every rule runs and a valid document has no errors", () => {
    expect(rules).toHaveLength(30)
    expect(validate(schema, parse('{ post(id: "1") { title author { name } } }'))).toEqual([])
  })

  test("stops after 100 errors and says so", () => {
    const source = `{ ${Array.from({ length: 150 }, (_, i) => `f${i}`).join(" ")} }`
    const errors = validate(schema, parse(source))
    expect(errors).toHaveLength(101)
    expect(errors[99]!.message).toBe('Cannot query field "f99" on type "Query".')
    expect(errors[100]!.message).toBe("Too many validation errors, error limit reached. Validation aborted.")
  })

  test("a validation error carries its rule, locations and code", () => {
    const [error] = validate(schema, parse("{ nope }"))
    expect(error).toMatchObject({
      rule: "5.3.1",
      locations: [{ line: 1, column: 3 }],
      extensions: { code: "GRAPHQL_VALIDATION_FAILED" },
    })
  })

  describe("suggestions", () => {
    const names = [
      ["a field", "{ posts { titel } }", 'Cannot query field "titel" on type "Post".', ' Did you mean "title"?'],
      [
        "an argument",
        '{ post(idd: "1") { title } }',
        'Unknown argument "idd" on field "Query.post".',
        ' Did you mean "id"?',
      ],
      ["a type", "fragment F on Pos { title }", 'Unknown type "Pos".', ' Did you mean "Post"?'],
    ] as const

    test("on adds Did you mean to fields, arguments and types", () => {
      for (const [, source, message, suggestion] of names) {
        const errors = validate(schema, parse(source), { suggestions: true })
        expect(errors.map((error) => error.message)).toContain(message + suggestion)
      }
    })

    test("off never names a schema member the client did not write", () => {
      for (const [, source, message] of names) {
        const errors = validate(schema, parse(source))
        expect(errors.map((error) => error.message)).toContain(message)
        for (const error of errors) expect(error.message).not.toContain("Did you mean")
      }
    })

    test("an enum value is suggested only when on", () => {
      const enumSchema = buildSchema([
        { file: "a.graphql", document: parse("type Query { sorted(by: Sort): Int } enum Sort { NEW OLD }") },
      ]).schema!
      const source = "{ sorted(by: OLDD) }"
      expect(validate(enumSchema, parse(source), { suggestions: true })[0]!.message).toBe(
        'Value "OLDD" does not exist in "Sort" enum. Did you mean "OLD"?',
      )
      expect(validate(enumSchema, parse(source))[0]!.message).toBe('Value "OLDD" does not exist in "Sort" enum.')
    })
  })

  describe("introspection", () => {
    test("off gives INTROSPECTION_DISABLED for __schema and __type, and __typename works", () => {
      const errors = validate(
        schema,
        parse('{ __schema { types { name } } __type(name: "Post") { name } post(id: "1") { __typename } }'),
      )
      expect(errors.map((error) => [error.extensions.code, error.locations[0]])).toEqual([
        ["INTROSPECTION_DISABLED", { line: 1, column: 3 }],
        ["INTROSPECTION_DISABLED", { line: 1, column: 31 }],
      ])
    })

    test("on lets __schema and __type through", () => {
      const source = '{ __schema { types { name } } __type(name: "Post") { name } }'
      expect(validate(schema, parse(source), { introspection: true })).toEqual([])
    })

    test("__schema below the query root is an ordinary unknown field", () => {
      const errors = validate(schema, parse('{ post(id: "1") { __schema { types { name } } } }'), {
        introspection: true,
      })
      expect(errors.map((error) => error.extensions.code)).toEqual(["GRAPHQL_VALIDATION_FAILED"])
    })
  })
})
