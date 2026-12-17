import { Island, useRoute } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import ClearSearch from "../islands/ClearSearch"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Search() {
  const { query } = useRoute()
  const q = String(query.q ?? "")
  return (
    <main data-hamur-swap="" data-hamur-prefetch="hover tap">
      <h1>{q ? `Results for ${q}` : "Search"}</h1>
      <form action="/search">
        <input name="q" defaultValue={q} aria-label="Search" />
        <button>Search</button>
      </form>
      <a href="/likes">Likes</a>
      <Island component={ClearSearch} props={{}} />
    </main>
  )
}
