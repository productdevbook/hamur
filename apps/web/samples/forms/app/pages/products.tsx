import { Link, useSearch } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { schema } from "../utils/standard-schema.ts"

export const search = schema<{ page: number; tab?: string }>(
  { type: "object", properties: { page: { type: "integer" }, tab: { type: "string" } } },
  (value) => {
    const query = (value ?? {}) as { page?: unknown; tab?: unknown }
    const page = query.page === undefined ? 1 : Number(query.page)
    if (!Number.isInteger(page) || page < 1)
      return { issues: [{ message: "page must be a whole number from 1", path: ["page"] }] }
    return { value: { page, ...(typeof query.tab === "string" ? { tab: query.tab } : {}) } }
  },
)

export const searchRetain = ["tab"]

export const meta = { searchError: "strip" } satisfies PageMeta

export default function Products() {
  const page = useSearch((current) => Number(current.page))
  return (
    <nav>
      <button type="button" onClick={() => page.set((prev) => ({ ...prev, page: Number(prev.page) + 1 }))}>
        Page {page.value + 1}
      </button>
      <Link to="/products" query={(prev) => ({ ...prev, page: 1 })}>
        First page
      </Link>
    </nav>
  )
}
