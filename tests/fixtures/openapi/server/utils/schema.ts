import type { StandardJSONSchemaV1, StandardSchemaV1 } from "hamur/server"

type Check<T> = (value: unknown) => { value: T } | { issues: Array<{ message: string; path?: PropertyKey[] }> }

export function schema<T>(
  jsonSchema: Record<string, unknown>,
  check: Check<T>,
): StandardSchemaV1<unknown, T> & StandardJSONSchemaV1<unknown, T> {
  return {
    "~standard": {
      version: 1,
      vendor: "fixture",
      validate: check,
      jsonSchema: { input: () => jsonSchema, output: () => jsonSchema },
    },
  } as StandardSchemaV1<unknown, T> & StandardJSONSchemaV1<unknown, T>
}

export const userId = schema<{ id: number }>(
  { type: "object", properties: { id: { type: "integer" } }, required: ["id"] },
  (value) => {
    const id = Number((value as { id: string }).id)
    return Number.isInteger(id) ? { value: { id } } : { issues: [{ message: "Expected an integer", path: ["id"] }] }
  },
)

export const newUser = schema<{ name: string }>(
  { type: "object", properties: { name: { type: "string", minLength: 1 } }, required: ["name"] },
  (value) => {
    const name = (value as { name?: unknown } | undefined)?.name
    return typeof name === "string" && name.length > 0
      ? { value: { name } }
      : { issues: [{ message: "Expected a name", path: ["name"] }] }
  },
)

export const user = schema<{ id: number; name: string }>(
  { type: "object", properties: { id: { type: "integer" }, name: { type: "string" } }, required: ["id", "name"] },
  (value) => ({ value: value as { id: number; name: string } }),
)

export const search = schema<{ term: string }>(
  { type: "object", properties: { term: { type: "string" } }, required: ["term"] },
  (value) => {
    const term = (value as { term?: unknown } | undefined)?.term
    return typeof term === "string" ? { value: { term } } : { issues: [{ message: "Expected a term", path: ["term"] }] }
  },
)

export const tick = schema<{ n: number }>(
  { type: "object", properties: { n: { type: "integer" } }, required: ["n"] },
  (value) => ({ value: value as { n: number } }),
)
