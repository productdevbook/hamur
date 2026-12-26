import { useAsyncData } from "@hamur/adapter-preact"
import { useState } from "preact/hooks"

let calls = 0

export default function Search() {
  const [term, setTerm] = useState("a")
  const result = useAsyncData(
    () => "search:" + term,
    async () => term + ++calls,
    { watch: [term] },
  )
  return (
    <main>
      <button onClick={() => setTerm("b")}>Search again</button>
      <p>{result.data}</p>
    </main>
  )
}
