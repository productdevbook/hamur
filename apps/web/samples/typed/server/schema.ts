import type { StandardSchemaV1 } from "hamur/server"

export const schema = <Out, In = Out>(): StandardSchemaV1<In, Out> => ({
  "~standard": { version: 1, vendor: "docs", validate: (value) => ({ value: value as Out }) },
})
