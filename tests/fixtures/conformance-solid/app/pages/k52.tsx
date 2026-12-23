import { useFetch, read } from "@hamur/adapter-solid"
import { loadK52 } from "#server"

export const reads = { k52: read(loadK52) }

export default function K52() {
  const fetched = useFetch<{ k52: string }>("/api/k52")
  return (
    <main>
      <h1>K52</h1>
      <p>{`K52 data: ${fetched.data()?.k52 ?? "loading"}`}</p>
    </main>
  )
}
