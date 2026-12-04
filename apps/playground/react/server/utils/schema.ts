import type { StandardJSONSchemaV1, StandardSchemaV1 } from "hamur/server"

type Check<T> = (value: unknown) => { value: T } | { issues: Array<{ message: string; path?: PropertyKey[] }> }

export function schema<T>(
  jsonSchema: Record<string, unknown>,
  check: Check<T>,
): StandardSchemaV1<unknown, T> & StandardJSONSchemaV1<unknown, T> {
  return {
    "~standard": {
      version: 1,
      vendor: "playground",
      validate: check,
      jsonSchema: { input: () => jsonSchema, output: () => jsonSchema },
    },
  } as StandardSchemaV1<unknown, T> & StandardJSONSchemaV1<unknown, T>
}

export const greetParams = schema<{ name: string }>(
  { type: "object", properties: { name: { type: "string", minLength: 1 } }, required: ["name"] },
  (value) => {
    const name = (value as { name?: unknown } | undefined)?.name
    return typeof name === "string" && name.length > 0
      ? { value: { name } }
      : { issues: [{ message: "Expected a name", path: ["name"] }] }
  },
)

export const greeting = schema<{ message: string }>(
  { type: "object", properties: { message: { type: "string" } }, required: ["message"] },
  (value) => ({ value: value as { message: string } }),
)
