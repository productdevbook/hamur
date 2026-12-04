import { useFetch, useHead } from "@hamur/adapter-html"

export default function Async(): string {
  useHead({ script: [{ innerHTML: "window.marker=1" }] })
  const result = useFetch<{ value: string }>("/api/async")
  return `<main><h1>Async: ${result.data?.value ?? "loading"}</h1></main>`
}
