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
