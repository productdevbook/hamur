import { useRoute } from "@hamur/adapter-html"
import type { StandardSchemaV1 } from "hamur/server"

export const search: StandardSchemaV1<Record<string, unknown>, { page: number; tab?: string }> = {
  "~standard": {
    version: 1,
    vendor: "fixture",
    validate(input) {
      const page = Number((input as Record<string, unknown>).page ?? 1)
      return Number.isInteger(page) && page >= 1
        ? { value: { page } }
        : { issues: [{ message: "page must be a positive integer", path: ["page"] }] }
    },
  },
}

export default function Search(): string {
  const route = useRoute()
  return `<h1>${route.name === "search" ? route.search.page : 0}</h1>`
}
