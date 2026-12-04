import type { StandardSchemaV1 } from "hamur/server"

export function schema<Out>(read: (value: unknown) => Out | string): StandardSchemaV1<Out, Out> {
  return {
    "~standard": {
      version: 1,
      vendor: "docs",
      validate(value) {
        const result = read(value)
        return typeof result === "string" ? { issues: [{ message: result }] } : { value: result }
      },
    },
  }
}
