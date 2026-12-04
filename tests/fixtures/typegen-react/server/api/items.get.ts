import { defineHandler, type StandardSchemaV1 } from "hamur/server"

const items: StandardSchemaV1<{ q: string; page?: number }> = {
  "~standard": {
    version: 1,
    vendor: "fixture",
    validate: (value) => ({ value: value as { q: string; page?: number } }),
  },
}

export const getApiItems = defineHandler({
  route: "/api/items",
  method: "GET",
  input: items,
  handler({ q }) {
    return { items: [q] }
  },
})
