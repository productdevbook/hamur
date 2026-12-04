import type { StandardJSONSchemaV1, StandardSchemaV1 } from "hamur/server"
import type { Row } from "@hamur/db/server"

type Todo = Row<"todos">

const row = () => ({
  type: "object",
  properties: {
    id: { type: "integer" },
    title: { type: "string" },
    done: { type: "integer" },
    created_at: { type: "string" },
  },
  required: ["id", "title", "done", "created_at"],
})

export const todo: StandardSchemaV1<unknown, Todo> & StandardJSONSchemaV1<unknown, Todo> = {
  "~standard": {
    version: 1,
    vendor: "docs",
    validate: (value) => ({ value: value as Todo }),
    jsonSchema: { input: row, output: row },
  },
}
