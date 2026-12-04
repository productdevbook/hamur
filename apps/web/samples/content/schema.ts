import type { StandardSchemaV1 } from "hamur/server"

type Schema<T> = StandardSchemaV1<unknown, T>

const make = <T>(
  validate: (value: unknown) => StandardSchemaV1.Result<T> | Promise<StandardSchemaV1.Result<T>>,
): Schema<T> => ({ "~standard": { version: 1, vendor: "docs", validate } })

const under = (key: PropertyKey, issues: ReadonlyArray<StandardSchemaV1.Issue>): StandardSchemaV1.Issue[] =>
  issues.map((issue) => ({ ...issue, path: [key, ...(issue.path ?? [])] }))

export const string = (): Schema<string> =>
  make<string>((value) => (typeof value === "string" ? { value } : { issues: [{ message: "Expected string" }] }))

export const optional = <T>(schema: Schema<T>): Schema<T | undefined> =>
  make<T | undefined>((value) => (value === undefined ? { value } : schema["~standard"].validate(value)))

export const array = <T>(item: Schema<T>): Schema<T[]> =>
  make<T[]>(async (value) => {
    if (!Array.isArray(value)) return { issues: [{ message: "Expected array" }] }
    const output: T[] = []
    for (const [index, entry] of value.entries()) {
      const result = await item["~standard"].validate(entry)
      if (result.issues) return { issues: under(index, result.issues) }
      output.push(result.value)
    }
    return { value: output }
  })

type Shape = Record<string, Schema<any>>

export const object = <S extends Shape>(shape: S): Schema<{ [K in keyof S]: StandardSchemaV1.InferOutput<S[K]> }> =>
  make<{ [K in keyof S]: StandardSchemaV1.InferOutput<S[K]> }>(async (value) => {
    if (typeof value !== "object" || value === null) return { issues: [{ message: "Expected object" }] }
    const output: Record<string, unknown> = { ...value }
    const issues: StandardSchemaV1.Issue[] = []
    for (const [key, schema] of Object.entries(shape)) {
      const result = await schema["~standard"].validate((value as Record<string, unknown>)[key])
      if (result.issues) issues.push(...under(key, result.issues))
      else output[key] = result.value
    }
    return issues.length > 0 ? { issues } : { value: output as { [K in keyof S]: StandardSchemaV1.InferOutput<S[K]> } }
  })
