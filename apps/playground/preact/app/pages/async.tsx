import { Link, useFetch } from "@hamur/adapter-preact"

export default function Async() {
  const { data } = useFetch<{ value: string }>("/api/async")
  return (
    <main>
      <h1>Async: {data?.value ?? "loading"}</h1>
      <nav>
        <Link to="/">Home</Link>
      </nav>
    </main>
  )
}
