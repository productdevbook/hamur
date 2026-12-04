import { useAsyncData } from "@hamur/adapter-html"
import { k74Greet } from "#server"

export default function K74(): string {
  const { data } = useAsyncData(k74Greet, { name: "k74" })
  return `<main><h1>K74</h1><p>Greeting: ${data?.greeting ?? "loading"}</p></main>`
}
