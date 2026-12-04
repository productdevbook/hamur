import { useFetch } from "@hamur/adapter-preact"

export default function AwaitPage() {
  const { data } = useFetch<{ text: string }>("/api/await")
  return (
    <main>
      <h1>{data?.text ?? "Waiting"}</h1>
    </main>
  )
}
