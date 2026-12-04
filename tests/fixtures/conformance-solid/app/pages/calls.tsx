import { Link, useFetch } from "@hamur/adapter-solid"

export default function Calls() {
  const { data, status } = useFetch<{ calls: number }>("/api/count")
  return (
    <main>
      <h1>Calls</h1>
      <p>{`Calls: ${data()?.calls ?? "loading"}`}</p>
      <p>{`Status: ${status()}`}</p>
      <Link to="/about">About</Link>
    </main>
  )
}
