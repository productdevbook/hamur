import { useFetch, useState } from "@hamur/adapter-solid"

export default function StaticFetch() {
  const { data } = useFetch<number>("/api/n")
  const [k48] = useState("k48", () => (import.meta.server ? "from-build" : "from-client"))
  return (
    <main>
      <p>{`Fetch: ${data() ?? "none"}`}</p>
      <p>{`State: ${k48()}`}</p>
    </main>
  )
}
