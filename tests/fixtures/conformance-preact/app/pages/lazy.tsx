import { useFetch } from "@hamur/adapter-preact"

export default function Lazy() {
  const { data, status } = useFetch<{ v: string }>("/api/slow", { lazy: true })
  return (
    <main>
      <p>{`Lazy: ${status} ${data?.v ?? "none"}`}</p>
    </main>
  )
}
