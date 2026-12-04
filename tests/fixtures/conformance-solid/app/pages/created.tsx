import { createUseFetch } from "@hamur/adapter-solid"

const useApi = createUseFetch({ baseURL: "/api", headers: { "x-k": "1" } })

export default function Created() {
  const { data, pending } = useApi<{ xk: string | null }>("/xk")
  return (
    <main>
      <h1>Created</h1>
      <p>{`Created: ${data()?.xk ?? "loading"} pending=${pending()}`}</p>
    </main>
  )
}
