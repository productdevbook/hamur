import { $, component$ } from "@qwik.dev/core"
import {
  Link,
  param,
  read,
  useData,
  useLayoutSegment,
  useLayoutSegments,
  useMatches,
  useResolvedPath,
  useRoute,
  useSearch,
} from "@hamur/adapter-qwik"

function readItem({ id }: { id: string }) {
  return { title: `Item ${id} data` }
}

export const reads = { item: read(readItem, { id: param("id") }) }

export default component$(() => {
  const route = useRoute()
  const segments = useLayoutSegments()
  const segment = useLayoutSegment()
  const sibling = useResolvedPath("8")
  const matches = useMatches()
  const data = useData(reads)
  const search = useSearch()
  const page = useSearch($((value: Record<string, unknown>) => String(value.page ?? "none")))
  return (
    <main>
      <h1>Item page {route.params.id}</h1>
      <p id="segments">Segments: {segments.value.join(",")}</p>
      <p id="segment">Segment: {String(segment.value)}</p>
      <p id="resolved">Resolved: {sibling.value}</p>
      <p id="matches">Matches: {matches.value.map((match) => match.name).join(",")}</p>
      <p id="data">Data: {data.value.item.title}</p>
      <p id="search">Search: {JSON.stringify(search.value.value)}</p>
      <p id="page">Page: {page.value.value}</p>
      <button type="button" id="next-page" onClick$={() => search.set({ page: "2" })}>
        Next page
      </button>
      <button
        type="button"
        id="bump-twice"
        onClick$={() => {
          const bump = (prev: Record<string, unknown>) => ({ page: String(Number(prev.page ?? 0) + 1) })
          void search.set(bump)
          void search.set(bump)
        }}
      >
        Bump twice
      </button>
      <Link to="/items/7" id="self-link" activeClass="on" exactActiveClass="exact">
        Self
      </Link>
    </main>
  )
})
