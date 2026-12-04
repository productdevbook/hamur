import { Link, useFetch, useHead } from "@hamur/adapter-solid"

export default function HeadLeak() {
  useHead({ meta: [{ name: "k32" }] })
  const { data } = useFetch<{ hello: string }>("/api/hello")
  return (
    <main>
      <h1>Head leak</h1>
      <p>{`Hello: ${data()?.hello ?? "loading"}`}</p>
      <Link to="/about">About</Link>
    </main>
  )
}
