import { read, searchParam, useData } from "@hamur/adapter-react"
import type { StandardSchemaV1 } from "hamur/server"
import { searchPosts } from "#server"

export const search: StandardSchemaV1<{ page?: number }, { page: number }> = {
  "~standard": {
    version: 1,
    vendor: "docs",
    validate: (input) => ({ value: { page: Number((input as Record<string, unknown>).page ?? 1) } }),
  },
}

export const reads = { found: read(searchPosts, { page: searchParam<number>("page") }) }

export default function Search() {
  const { found } = useData(reads)
  return (
    <h1>
      Page {found.page}: {found.titles.join(", ")}
    </h1>
  )
}
