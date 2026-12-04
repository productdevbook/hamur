import { Link, useFetch, useHead } from "@hamur/adapter-html"

export default function HeadLeak(): string {
  useHead({ meta: [{ name: "k32" }] })
  const result = useFetch<{ hello: string }>("/api/hello")
  return `<main><h1>Head leak</h1><p>Hello: ${result.data?.hello ?? "loading"}</p>${Link({ to: "/about", children: "About" })}</main>`
}
