import type { StandardSchemaV1 } from "../../packages/hamur/src/server/standard-schema.ts"

export type Query = Record<string, string | string[]>

export function schemaOf<Output>(
  validate: (
    input: Query,
  ) =>
    | { value: Output }
    | { issues: Array<{ message: string; path?: ReadonlyArray<PropertyKey> }> }
    | Promise<{ value: Output } | { issues: Array<{ message: string; path?: ReadonlyArray<PropertyKey> }> }>,
): StandardSchemaV1<Query, Output> {
  return {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (input) =>
        validate(input as Query) as StandardSchemaV1.Result<Output> | Promise<StandardSchemaV1.Result<Output>>,
    },
  }
}

/** `page` coerced to a number >= 1 with default 1, `tab` an optional string; unknown keys are dropped. */
export const postsSearch = schemaOf((input) => {
  const issues: Array<{ message: string; path: string[] }> = []
  const page = input.page === undefined ? 1 : Number(input.page)
  if (!Number.isInteger(page) || page < 1) issues.push({ message: "Expected a positive integer", path: ["page"] })
  if (Array.isArray(input.tab)) issues.push({ message: "Expected a string", path: ["tab"] })
  return issues.length ? { issues } : { value: { page, ...(typeof input.tab === "string" ? { tab: input.tab } : {}) } }
})
