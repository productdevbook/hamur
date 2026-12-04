import { useAsyncData } from "@hamur/adapter-html"
import { k75Hello } from "#server"

export default function K75(): string {
  const { data } = useAsyncData(k75Hello, { name: "world" })
  return `<main><h1>K75</h1><p>Hello: ${data?.hello ?? "loading"}</p></main>`
}
