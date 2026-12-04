import { useFetch } from "@hamur/adapter-preact"

export default function ClientOnlyPage() {
  const { data, status } = useFetch<number>("/api/n", { server: false })
  return (
    <main>
      <p>{`ClientOnly: ${status} ${data ?? "none"}`}</p>
    </main>
  )
}
