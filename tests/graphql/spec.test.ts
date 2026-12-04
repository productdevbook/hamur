import { describe, expect, test } from "bun:test"
import { GraphQLSyntaxError } from "../../packages/hamur/src/server/graphql/lexer.ts"
import { parse, parseValue } from "../../packages/hamur/src/server/graphql/parser.ts"
import { print } from "../../packages/hamur/src/server/graphql/printer.ts"
import {
  buildSchema,
  inputTypesOf,
  loadSchema,
  serializeSchema,
  type CompactSchema,
  type GraphQLSchema,
} from "../../packages/hamur/src/server/graphql/schema.ts"
import { GRAPHQL_SPEC_EDITION } from "../../packages/hamur/src/server/graphql/spec.ts"
import {
  coerceInput,
  coerceLiteral,
  InputError,
  serializeBuiltinScalar,
  typeRefFromString,
} from "../../packages/hamur/src/server/graphql/values.ts"

const edition = await import(`./spec/${GRAPHQL_SPEC_EDITION}/type-system.ts`)
const language = (await import(
  `./spec/${GRAPHQL_SPEC_EDITION}/language.ts`
)) as typeof import("./spec/September2026/language.ts")

const withoutLocations = (node: unknown) =>
  JSON.parse(JSON.stringify(node, (key, value) => (key === "loc" || key === "block" ? undefined : value)))

describe(`GraphQL ${GRAPHQL_SPEC_EDITION} language (2)`, () => {
  for (const example of [...language.documents, ...language.typeSystemDocuments]) {
    test(example.name, () => {
      const document = parse(example.source)
      example.check?.(document)
      if (example.typeSystem) return
      const printed = print(document)
      expect(withoutLocations(parse(printed))).toEqual(withoutLocations(document))
      expect(print(parse(printed))).toBe(printed)
    })
  }

  for (const example of language.values) {
    test(example.name, () => {
      const node = parseValue(example.source)
      expect(node.kind === "StringValue" && node.value).toBe(example.value)
    })
  }

  for (const example of language.responses) {
    test(example.name, () => {
      expect(() => JSON.parse(example.source)).not.toThrow()
    })
  }

  for (const example of language.invalidDocuments) {
    test(example.name, () => {
      let error: unknown
      try {
        parse(example.source)
      } catch (thrown) {
        error = thrown
      }
      expect(error).toBeInstanceOf(GraphQLSyntaxError)
      const syntax = error as GraphQLSyntaxError
      expect({ message: syntax.message, line: syntax.line, column: syntax.column }).toEqual({
        message: example.message,
        line: example.line,
        column: example.column,
      })
    })
  }
})

function build(files: Record<string, string>) {
  const sources = Object.keys(files)
    .sort()
    .map((file) => ({ file, document: parse(files[file]!) }))
  return buildSchema(sources)
}

describe(`GraphQL ${GRAPHQL_SPEC_EDITION} type system: examples`, () => {
  for (const example of edition.validSchemas as Array<(typeof edition.validSchemas)[number]>) {
    test(`${example.section} ${example.name}`, () => {
      const result = build(example.files)
      expect(result.errors).toEqual([])
      const schema = result.schema!
      example.check?.(schema)

      const wire = JSON.parse(serializeSchema(result.compact!, { descriptions: true })) as CompactSchema
      expect(wire).toEqual(JSON.parse(JSON.stringify(result.compact)))
      const loaded = loadSchema(wire)
      expect([...loaded.types.keys()]).toEqual([...schema.types.keys()])
      expect(loaded.roots.query.name).toBe(schema.roots.query.name)
    })
  }
})

describe(`GraphQL ${GRAPHQL_SPEC_EDITION} type system: counter-examples`, () => {
  for (const example of edition.invalidSchemas as Array<(typeof edition.invalidSchemas)[number]>) {
    test(`${example.section} ${example.name}`, () => {
      const result = build(example.files)
      expect(result.schema).toBeUndefined()
      expect(result.compact).toBeUndefined()
      expect(
        result.errors.map((error) => ({ rule: error.rule, file: error.file, line: error.line, column: error.column })),
      ).toEqual(
        example.errors.map((error: (typeof example.errors)[number]) => ({
          rule: error.rule,
          file: error.file ?? "a.graphql",
          line: error.line,
          column: error.column,
        })),
      )
      example.errors.forEach((expected: (typeof example.errors)[number], index: number) => {
        expect(result.errors[index]!.message).toContain(expected.message)
      })
    })
  }
})

const coercionSchema: GraphQLSchema = (() => {
  const result = build({ "a.graphql": edition.coercionSchema })
  expect(result.errors).toEqual([])
  return result.schema!
})()
const inputTypes = inputTypesOf(coercionSchema)

function coerce(entry: { type: string; literal?: string; variables?: Record<string, unknown>; value?: unknown }) {
  const type = typeRefFromString(entry.type)
  return entry.literal === undefined
    ? coerceInput(inputTypes, entry.value, type)
    : coerceLiteral(inputTypes, parseValue(entry.literal), type, entry.variables)
}

function table(title: string, cases: Array<(typeof edition.scalarLiteralCases)[number]>) {
  describe(title, () => {
    for (const entry of cases) {
      const input = entry.literal === undefined ? (JSON.stringify(entry.value) ?? String(entry.value)) : entry.literal
      const variables = entry.variables ? ` with ${JSON.stringify(entry.variables)}` : ""
      test(`${entry.section} ${entry.type}: ${input}${variables}`, () => {
        if (entry.result === edition.ERROR) {
          expect(() => coerce(entry)).toThrow(InputError)
        } else {
          expect(coerce(entry)).toEqual(entry.result)
        }
      })
    }
  })
}

table("scalar input coercion: literals (3.5)", edition.scalarLiteralCases)
table("scalar input coercion: variable values (3.5)", edition.scalarValueCases)
table("input object coercion (3.10)", edition.inputObjectCases)
table("OneOf input object coercion (3.10.1)", edition.oneOfCases)

describe("scalar result coercion (3.5)", () => {
  for (const entry of edition.scalarResultCases as Array<(typeof edition.scalarResultCases)[number]>) {
    test(`${entry.section} ${entry.scalar}: ${String(JSON.stringify(entry.internal) ?? entry.internal)}`, () => {
      if (entry.result === edition.ERROR) {
        expect(() => serializeBuiltinScalar(entry.scalar, entry.internal)).toThrow(InputError)
      } else {
        expect(Object.is(serializeBuiltinScalar(entry.scalar, entry.internal), entry.result)).toBe(true)
      }
    })
  }
})
