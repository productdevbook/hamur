import type { StandardSchemaV1 } from "hamur/server"

export const schema = <Out>(): StandardSchemaV1<Out, Out> => ({
  "~standard": { version: 1, vendor: "docs", validate: (value) => ({ value: value as Out }) },
})
