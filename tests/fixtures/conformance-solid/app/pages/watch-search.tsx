import { useAsyncData } from "@hamur/adapter-solid"
import { createSignal } from "solid-js"

let calls = 0

export default function Search() {
  const [term, setTerm] = createSignal("a")
  const [page, setPage] = createSignal(1)
  const filters = { page }
  const result = useAsyncData(
    () => "search:" + term(),
    async () => (typeof window === "undefined" ? "server" : term() + ++calls),
    {
      watch: [
        term,
        () => {
          filters.page()
          return filters
        },
      ],
    },
  )
  return (
    <main>
      <button onClick={() => setTerm("b")}>Search again</button>
      <button onClick={() => setPage(2)}>Refresh filters</button>
      <p>{result.data()}</p>
    </main>
  )
}
