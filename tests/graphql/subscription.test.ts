import { describe, expect, test } from "bun:test"
import {
  buildSchema as buildReference,
  parse as parseReference,
  subscribe as subscribeReference,
  type GraphQLObjectType,
} from "graphql"
import type { OperationDefinitionNode } from "../../packages/hamur/src/server/graphql/ast.ts"
import { formatError, type GraphQLError } from "../../packages/hamur/src/server/graphql/errors.ts"
import { createPlanStore, inputTypesFor } from "../../packages/hamur/src/server/graphql/execute.ts"
import { parse } from "../../packages/hamur/src/server/graphql/parser.ts"
import { loadResolvers } from "../../packages/hamur/src/server/graphql/resolvers.ts"
import { buildSchema } from "../../packages/hamur/src/server/graphql/schema.ts"
import { GRAPHQL_SPEC_EDITION } from "../../packages/hamur/src/server/graphql/spec.ts"
import { loadSubscriber, subscribe } from "../../packages/hamur/src/server/graphql/subscribe.ts"
import { validate } from "../../packages/hamur/src/server/graphql/validate.ts"
import { coerceVariableValues } from "../../packages/hamur/src/server/graphql/values.ts"
import type { Needle } from "./spec/September2026/execution-types.ts"
import type { SubscriptionCase } from "./spec/September2026/subscription.ts"

const cases = (await import(`./spec/${GRAPHQL_SPEC_EDITION}/subscription.ts`)).default as SubscriptionCase[]

interface Outcome {
  results: unknown[]
  rejected?: string
}

function locate(source: string, needle: Needle): { line: number; column: number } {
  const [text, occurrence] = typeof needle === "string" ? [needle, 1] : needle
  let index = -1
  for (let found = 0; found < occurrence; found++) index = source.indexOf(text, index + 1)
  const before = source.slice(0, index).split("\n")
  return { line: before.length, column: before[before.length - 1]!.length + 1 }
}

const json = (value: unknown) => JSON.parse(JSON.stringify(value))

async function drain(stream: AsyncIterableIterator<unknown>, cancelAfter: number | undefined): Promise<Outcome> {
  const results: unknown[] = []
  try {
    for (;;) {
      if (cancelAfter !== undefined && results.length === cancelAfter) {
        await stream.return?.()
        return { results }
      }
      const step = await stream.next()
      if (step.done) return { results }
      results.push(step.value)
    }
  } catch (error) {
    return { results, rejected: (error as Error).message }
  }
}

function format(errors: GraphQLError[]) {
  return errors.map((error) => {
    const formatted = formatError(error, { maskErrors: false })
    delete formatted.extensions
    return formatted
  })
}

async function hamur(testCase: SubscriptionCase): Promise<Outcome> {
  const built = buildSchema([{ file: "schema.graphql", document: parse(testCase.schema) }])
  if (!built.schema) throw new Error(built.errors.map((error) => error.message).join("\n"))
  const schema = built.schema
  const resolvers = await loadResolvers(
    {
      resolvers: [
        {
          file: "case.resolver.ts",
          load: async () => ({ default: { Query: { ok: () => true }, ...testCase.resolvers() } }),
        },
      ],
    },
    schema,
    loadSubscriber,
  )
  const document = parse(testCase.query)
  expect(validate(schema, document).map((error) => error.message)).toEqual([])
  const operation = document.definitions.find(
    (definition): definition is OperationDefinitionNode => definition.kind === "OperationDefinition",
  )!
  const coerced = coerceVariableValues(
    inputTypesFor(schema, resolvers),
    operation.variableDefinitions,
    testCase.variables,
  )
  expect(coerced.errors).toEqual([])
  const stream = await subscribe({
    schema,
    resolvers,
    document,
    operation,
    plans: createPlanStore(),
    variables: coerced.values,
    context: { event: {} as never },
  })
  if (!(Symbol.asyncIterator in stream)) return { results: [{ errors: format(stream.errors) }] }
  const outcome = await drain(stream, testCase.cancelAfter)
  outcome.results = outcome.results.map((result) => {
    const { data, errors } = result as { data: unknown; errors?: GraphQLError[] }
    return errors ? { errors: format(errors), data } : { data }
  })
  return json(outcome)
}

async function reference(testCase: SubscriptionCase): Promise<Outcome> {
  const schema = buildReference(testCase.schema)
  for (const [typeName, fields] of Object.entries(testCase.resolvers())) {
    const type = schema.getType(typeName) as GraphQLObjectType
    for (const [fieldName, resolver] of Object.entries(fields as Record<string, unknown>)) {
      const field = type.getFields()[fieldName]!
      if (typeof resolver === "function") field.resolve = resolver as never
      else Object.assign(field, resolver)
    }
  }
  const stream = await subscribeReference({
    schema,
    document: parseReference(testCase.query),
    variableValues: testCase.variables,
  })
  if (!(Symbol.asyncIterator in stream)) return json({ results: [stream] })
  return json(await drain(stream as AsyncIterableIterator<unknown>, testCase.cancelAfter))
}

function expected(testCase: SubscriptionCase): Outcome {
  const error = (entry: NonNullable<SubscriptionCase["requestError"]>) => ({
    message: entry.message,
    ...(entry.at ? { locations: entry.at.map((needle) => locate(testCase.query, needle)) } : {}),
    ...(entry.path ? { path: entry.path } : {}),
  })
  if (testCase.requestError) return { results: [{ errors: [error(testCase.requestError)] }] }
  const results = (testCase.results ?? []).map((result) =>
    result.errors ? { errors: result.errors.map(error), data: result.data } : { data: result.data },
  )
  return testCase.rejects ? { results, rejected: testCase.rejects } : { results }
}

describe(`GraphQL ${GRAPHQL_SPEC_EDITION} subscriptions (6.2.3)`, () => {
  for (const testCase of cases) {
    test(`${testCase.section} ${testCase.name}`, async () => {
      expect(await hamur(testCase)).toEqual(expected(testCase))
      testCase.verify?.()
    })
  }
})

describe("subscriptions against graphql-js", () => {
  for (const testCase of cases) {
    if (testCase.oracle === false) continue
    test(`${testCase.section} ${testCase.name}`, async () => {
      const ours = await hamur(testCase)
      const theirs = await reference(testCase)
      expect(ours).toEqual(theirs)
    })
  }
})
