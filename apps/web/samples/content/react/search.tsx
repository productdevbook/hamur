import { useSearchCollection, type SearchHit } from "@hamur/content/react"
import { useState } from "react"

export function SearchBox() {
  const { status, search } = useSearchCollection("docs")
  const [hits, setHits] = useState<SearchHit[]>([])
  return (
    <div>
      <input type="search" onChange={async (event) => setHits(await search(event.target.value, { limit: 8 }))} />
      {status === "loading" && <p>Loading the index</p>}
      <ul>
        {hits.map((hit) => (
          <li key={hit.id}>
            <a href={hit.id}>{hit.titles.concat(hit.title).join(" > ")}</a>
          </li>
        ))}
      </ul>
    </div>
  )
}
