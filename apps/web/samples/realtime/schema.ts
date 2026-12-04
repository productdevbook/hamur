import type { StandardJSONSchemaV1, StandardSchemaV1 } from "hamur/server"

type Issue = { message: string; path?: PropertyKey[] }
type Typed<T> = StandardSchemaV1<T, T> & StandardJSONSchemaV1<T, T>

export function schema<T>(check: (value: unknown) => { value: T } | { issues: Issue[] }): Typed<T> {
  const json = () => ({ type: "object" })
  return {
    "~standard": { version: 1, vendor: "docs", validate: check, jsonSchema: { input: json, output: json } },
  } as Typed<T>
}
