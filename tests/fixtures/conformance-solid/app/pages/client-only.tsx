import { useFetch } from "@hamur/adapter-solid"

export default function ClientOnlyPage() {
  const { data, status } = useFetch<number>("/api/n", { server: false })
  return (
    <main>
      <p>{`ClientOnly: ${status()} ${data() ?? "none"}`}</p>
    </main>
  )
}
