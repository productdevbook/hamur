import { useSearchCollection, type SearchHit } from "@hamur/content/react"
import { useState } from "react"

export default function Search() {
  const { status, search } = useSearchCollection("docs")
  const [hits, setHits] = useState<SearchHit[]>([])
  return (
    <section>
      <button type="button" id="search" onClick={async () => setHits(await search("intro"))}>
        Search
      </button>
      <p id="status">{status}</p>
      <p id="hits">{hits.map((hit) => hit.title).join(", ")}</p>
    </section>
  )
}
