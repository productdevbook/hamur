import { useFetch, useHead } from "@hamur/adapter-solid"

export default function Async() {
  useHead({ script: [{ innerHTML: "window.marker=1" }] })
  const { data } = useFetch<{ value: string }>("/api/async")
  return (
    <main>
      <h1>{`Async: ${data()?.value ?? "loading"}`}</h1>
    </main>
  )
}
