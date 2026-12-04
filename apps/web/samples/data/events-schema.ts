import type { StandardSchemaV1 } from "hamur/server"

export function object<T>(shape: { [K in keyof T]: "string" | "number" }): StandardSchemaV1<T, T> {
  return {
    "~standard": {
      version: 1,
      vendor: "docs",
      validate(value) {
        const fields = (value ?? {}) as Record<string, unknown>
        const issues = Object.entries(shape as object).flatMap(([key, kind]) =>
          typeof fields[key] === kind ? [] : [{ message: `${key} must be a ${kind}`, path: [key] }],
        )
        return issues.length ? { issues } : { value: value as T }
      },
    },
  }
}
