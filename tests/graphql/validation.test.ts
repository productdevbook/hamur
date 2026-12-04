import { describe, expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { parse } from "../../packages/hamur/src/server/graphql/parser.ts"
import { buildSchema, type GraphQLSchema, type ObjectType } from "../../packages/hamur/src/server/graphql/schema.ts"
import { GRAPHQL_SPEC_EDITION } from "../../packages/hamur/src/server/graphql/spec.ts"
import { rules, runRules, validate, type ValidationRule } from "../../packages/hamur/src/server/graphql/validate.ts"
import type { ExpectedError, InvalidCase, Needle, RuleCases, ValidCase } from "./spec/September2026/validation/types.ts"

const directory = `./spec/${GRAPHQL_SPEC_EDITION}/validation`
const baseSchema = await Bun.file(new URL(`${directory}/schema.graphql`, import.meta.url)).text()

const TABLE: Array<[section: string, title: string, file: string]> = [
  ["5.1.1", "Executable Definitions", "executable-definitions"],
  ["5.2.1.1", "Operation Type Existence", "operation-type-existence"],
  ["5.2.2.1", "Operation Name Uniqueness", "operation-name-uniqueness"],
  ["5.2.3.1", "Lone Anonymous Operation", "lone-anonymous-operation"],
  ["5.2.4.1", "Single Root Field", "single-root-field"],
  ["5.3.1", "Field Selections", "field-selections"],
  ["5.3.2", "Field Selection Merging", "field-selection-merging"],
  ["5.3.3", "Leaf Field Selections", "leaf-field-selections"],
  ["5.4.1", "Argument Names", "argument-names"],
  ["5.4.2", "Argument Uniqueness", "argument-uniqueness"],
  ["5.4.3", "Required Arguments", "required-arguments"],
  ["5.5.1.1", "Fragment Name Uniqueness", "fragment-name-uniqueness"],
  ["5.5.1.2", "Fragment Spread Type Existence", "fragment-spread-type-existence"],
  ["5.5.1.3", "Fragments on Object, Interface or Union Types", "fragments-on-composite-types"],
  ["5.5.1.4", "Fragments Must Be Used", "fragments-must-be-used"],
  ["5.5.2.1", "Fragment Spread Target Defined", "fragment-spread-target-defined"],
  ["5.5.2.2", "Fragment Spreads Must Not Form Cycles", "fragment-spreads-must-not-form-cycles"],
  ["5.5.2.3", "Fragment Spread Is Possible", "fragment-spread-is-possible"],
  ["5.6.1", "Values of Correct Type", "values-of-correct-type"],
  ["5.6.2", "Input Object Field Names", "input-object-field-names"],
  ["5.6.3", "Input Object Field Uniqueness", "input-object-field-uniqueness"],
  ["5.6.4", "Input Object Required Fields", "input-object-required-fields"],
  ["5.7.1", "Directives Are Defined", "directives-are-defined"],
  ["5.7.2", "Directives Are in Valid Locations", "directives-are-in-valid-locations"],
  ["5.7.3", "Directives Are Unique per Location", "directives-are-unique-per-location"],
  ["5.8.1", "Variable Uniqueness", "variable-uniqueness"],
  ["5.8.2", "Variables Are Input Types", "variables-are-input-types"],
  ["5.8.3", "All Variable Uses Defined", "all-variable-uses-defined"],
  ["5.8.4", "All Variables Used", "all-variables-used"],
  ["5.8.5", "All Variable Usages Are Allowed", "all-variable-usages-are-allowed"],
]

function locate(source: string, needle: Needle): { line: number; column: number } {
  const [text, occurrence] = typeof needle === "string" ? [needle, 1] : needle
  let index = -1
  for (let found = 0; found < occurrence; found++) {
    index = source.indexOf(text, index + 1)
    if (index < 0) throw new Error(`"${text}" occurs fewer than ${occurrence} times in the example`)
  }
  const before = source.slice(0, index).split("\n")
  return { line: before.length, column: before[before.length - 1]!.length + 1 }
}

const schemas = new Map<string, GraphQLSchema>()

function schemaFor(testCase: ValidCase): GraphQLSchema {
  const sdl = testCase.schema ?? (testCase.extraSchema ? `${baseSchema}\n${testCase.extraSchema}` : baseSchema)
  const key = `${testCase.subscription ? "s" : "n"}:${sdl}`
  let schema = schemas.get(key)
  if (!schema) {
    const result = buildSchema([{ file: "schema.graphql", document: parse(sdl) }])
    if (!result.schema) throw new Error(result.errors.map((error) => error.message).join("\n"))
    schema = testCase.subscription ? withSubscription(result.schema) : result.schema
    schemas.set(key, schema)
  }
  return schema
}

function withSubscription(schema: GraphQLSchema): GraphQLSchema {
  const root = schema.getType("SubscriptionRoot") as ObjectType
  const subscription: ObjectType = { ...root, name: "Subscription" }
  const types = new Map(schema.types)
  types.set("Subscription", subscription)
  return { ...schema, types, getType: (name) => types.get(name), roots: { ...schema.roots, subscription } }
}

function expectedOf(section: string, testCase: InvalidCase) {
  return testCase.errors.map((error: ExpectedError) => ({
    rule: error.rule ?? section,
    message: error.message,
    locations: error.at.map((needle) => locate(testCase.source, needle)),
    code: error.code ?? "GRAPHQL_VALIDATION_FAILED",
  }))
}

function shape(
  errors: ReadonlyArray<{
    rule: string
    message: string
    locations: ReadonlyArray<{ line: number; column: number }>
    extensions: { code: string }
  }>,
) {
  return errors.map((error) => ({
    rule: error.rule,
    message: error.message,
    locations: [...error.locations],
    code: error.extensions.code,
  }))
}

const loaded = await Promise.all(
  TABLE.map(
    async ([section]) => (await import(`./spec/${GRAPHQL_SPEC_EDITION}/validation/${section}.ts`)).default as RuleCases,
  ),
)

for (const [index, [section, title, file]] of TABLE.entries()) {
  describe(`${section} ${title}`, () => {
    const cases = loaded[index]!
    const rule = rules.find((candidate) => candidate.section === section) as ValidationRule

    test("the rule file exports this section", async () => {
      const module = (await import(`../../packages/hamur/src/server/graphql/rules/${file}.ts`)) as { section: string }
      expect(module.section).toBe(section)
      expect(rule).toBeDefined()
    })

    for (const testCase of cases.valid) {
      test(`valid: ${testCase.name}`, () => {
        const schema = schemaFor(testCase)
        const document = parse(testCase.source)
        expect(shape(runRules([rule], schema, document, testCase.options))).toEqual([])
        expect(shape(validate(schema, document, testCase.options).filter((error) => error.rule === section))).toEqual(
          [],
        )
      })
    }

    for (const testCase of cases.invalid) {
      test(`invalid: ${testCase.name}`, () => {
        const schema = schemaFor(testCase)
        const document = parse(testCase.source)
        const expected = expectedOf(section, testCase)
        expect(shape(runRules([rule], schema, document, testCase.options))).toEqual(
          expected.filter((error) => error.rule === section),
        )
        const involved = new Set(expected.map((error) => error.rule).concat(section))
        const through = validate(schema, document, testCase.options).filter((error) => involved.has(error.rule))
        expect(shape(through)).toEqual(expected)
      })
    }
  })
}

describe("5 rules", () => {
  test("rules/ holds exactly the 30 files of the table", () => {
    const files = readdirSync(new URL("../../packages/hamur/src/server/graphql/rules", import.meta.url))
      .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
      .sort()
    expect(files).toEqual(TABLE.map(([, , file]) => `${file}.ts`).sort())
    expect(rules.map((rule) => rule.section)).toEqual(TABLE.map(([section]) => section))
  })

  test("a document valid for every rule passes all of them", () => {
    const result = buildSchema([{ file: "schema.graphql", document: parse(baseSchema) }])
    const source = `
      query Fetch($search: FindDogInput, $home: Boolean = true) {
        dog { ...Names isHouseTrained(atOtherHomes: $home) }
        findDog(searchBy: $search) { name }
        arguments { multipleRequirements(x: 1, y: 2) }
      }
      mutation Add($cat: CatInput!) { addPet(pet: { cat: $cat }) { name } }
      fragment Names on Dog { name nickname @include(if: true) }
    `
    expect(shape(validate(result.schema!, parse(source)))).toEqual([])
  })
})
