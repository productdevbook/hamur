import { useAsyncData } from "@hamur/adapter-react"
import { useState } from "react"

let calls = 0

export default function Search() {
  const [term, setTerm] = useState("a")
  return (
    <main>
      <button onClick={() => setTerm("b")}>Search again</button>
      <Result term={term} />
      <Result term={term} />
    </main>
  )
}

function Result({ term }: { term: string }) {
  const result = useAsyncData(
    () => "search:" + term,
    async () => term + ++calls,
    { watch: [term] },
  )
  return <p>{result.data}</p>
}
