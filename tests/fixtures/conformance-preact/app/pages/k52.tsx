import { useFetch } from "@hamur/adapter-preact"

export default function K52() {
  const { data } = useFetch<{ k52: string }>("/api/k52")
  return (
    <main>
      <h1>K52</h1>
      <p>{`K52 data: ${data?.k52 ?? "loading"}`}</p>
    </main>
  )
}
