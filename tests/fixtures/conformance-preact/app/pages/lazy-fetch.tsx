import { useLazyFetch } from "@hamur/adapter-preact"

export default function LazyFetch() {
  const { data, status, pending } = useLazyFetch<{ v: string }>("/api/slow")
  return (
    <main>
      <p>{`Lazy fetch: ${status} pending=${pending} ${data?.v ?? "none"}`}</p>
    </main>
  )
}
