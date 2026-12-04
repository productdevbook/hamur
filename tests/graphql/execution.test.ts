import { describe, expect, test } from "bun:test"
import { execute, createPlanStore, inputTypesFor } from "../../packages/hamur/src/server/graphql/execute.ts"
import type { OperationDefinitionNode } from "../../packages/hamur/src/server/graphql/ast.ts"
import { formatError } from "../../packages/hamur/src/server/graphql/errors.ts"
import { parse } from "../../packages/hamur/src/server/graphql/parser.ts"
import { loadResolvers } from "../../packages/hamur/src/server/graphql/resolvers.ts"
import { buildSchema } from "../../packages/hamur/src/server/graphql/schema.ts"
import { GRAPHQL_SPEC_EDITION } from "../../packages/hamur/src/server/graphql/spec.ts"
import { validate } from "../../packages/hamur/src/server/graphql/validate.ts"
import { coerceVariableValues } from "../../packages/hamur/src/server/graphql/values.ts"
import type { ExecutionCase, Needle } from "./spec/September2026/execution-types.ts"

const directory = `./spec/${GRAPHQL_SPEC_EDITION}`
const execution = (await import(`${directory}/execution.ts`)).default as ExecutionCase[]
const response = (await import(`${directory}/response.ts`)).default as ExecutionCase[]

function locate(source: string, needle: Needle): { line: number; column: number } {
  const [text, occurrence] = typeof needle === "string" ? [needle, 1] : needle
  let index = -1
  for (let found = 0; found < occurrence; found++) {
    index = source.indexOf(text, index + 1)
    if (index < 0) throw new Error(`"${text}" occurs fewer than ${occurrence} times in the query`)
  }
  const before = source.slice(0, index).split("\n")
  return { line: before.length, column: before[before.length - 1]!.length + 1 }
}

async function body(testCase: ExecutionCase) {
  const built = buildSchema([{ file: "schema.graphql", document: parse(testCase.schema) }])
  if (!built.schema) throw new Error(built.errors.map((error) => error.message).join("\n"))
  const schema = built.schema
  const resolvers = await loadResolvers(
    { resolvers: [{ file: "case.resolver.ts", load: async () => ({ default: testCase.resolvers() }) }] },
    schema,
  )
  const document = parse(testCase.query)
  expect(validate(schema, document).map((error) => error.message)).toEqual([])
  const operations = document.definitions.filter(
    (definition): definition is OperationDefinitionNode => definition.kind === "OperationDefinition",
  )
  const operation = testCase.operationName
    ? operations.find((candidate) => candidate.name?.value === testCase.operationName)!
    : operations[0]!
  const coerced = coerceVariableValues(
    inputTypesFor(schema, resolvers),
    operation.variableDefinitions,
    testCase.variables,
  )
  expect(coerced.errors).toEqual([])
  const result = await execute({
    schema,
    resolvers,
    document,
    operation,
    plans: createPlanStore(),
    variables: coerced.values,
    context: { event: {} as never },
  })
  const errors = result.errors?.map((error) => {
    const formatted = formatError(error, { maskErrors: false })
    if (formatted.extensions) {
      const { stack: _, ...rest } = formatted.extensions
      if (Object.keys(rest).length > 0) formatted.extensions = rest
      else delete formatted.extensions
    }
    return formatted
  })
  return errors ? { errors, data: result.data } : { data: result.data }
}

function expectedBody(testCase: ExecutionCase) {
  if (!testCase.errors) return { data: testCase.data }
  const errors = testCase.errors.map((error) => ({
    message: error.message,
    ...(error.at ? { locations: error.at.map((needle) => locate(testCase.query, needle)) } : {}),
    ...(error.path ? { path: error.path } : {}),
    ...(error.extensions ? { extensions: error.extensions } : {}),
  }))
  return { errors, data: testCase.data }
}

function suite(title: string, cases: ExecutionCase[]) {
  describe(`GraphQL ${GRAPHQL_SPEC_EDITION} ${title}`, () => {
    for (const testCase of cases) {
      test(`${testCase.section} ${testCase.name}`, async () => {
        const actual = await body(testCase)
        const expected = expectedBody(testCase)
        expect(JSON.parse(JSON.stringify(actual))).toEqual(JSON.parse(JSON.stringify(expected)))
        expect(JSON.stringify(actual)).toBe(JSON.stringify(expected))
        testCase.verify?.()
      })
    }
  })
}

suite("execution (6)", execution)
suite("response (7)", response)
