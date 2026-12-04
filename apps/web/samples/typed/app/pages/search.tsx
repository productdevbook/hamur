import type { StandardSchemaV1 } from "hamur/server"
import type { Route } from "./+types/search"

export const search: StandardSchemaV1<Record<string, unknown>, { page: number }> = {
  "~standard": {
    version: 1,
    vendor: "docs",
    validate: (input) => ({ value: { page: Number((input as Record<string, unknown>).page ?? 1) } }),
  },
}

export const nextPage = (ctx: Route.LoadContext) => ctx.search.page + 1

export default function Search() {
  return <h1>Search</h1>
}
