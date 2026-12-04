import { createUseFetch } from "@hamur/adapter-html"

const useApi = createUseFetch({ baseURL: "/api", headers: { "x-k": "1" } })

export default function Created(): string {
  const result = useApi<{ xk: string | null }>("/xk")
  return `<main><h1>Created</h1><p>Created: ${result.data?.xk ?? "loading"} pending=${result.pending}</p></main>`
}
