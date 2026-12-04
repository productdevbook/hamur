import { useFetch } from "@hamur/adapter-react"

export default function CookieSsr() {
  const { data } = useFetch<{ ok: boolean }>("/api/k37")
  return (
    <main>
      <h1>{`OK: ${data?.ok ?? "loading"}`}</h1>
    </main>
  )
}
