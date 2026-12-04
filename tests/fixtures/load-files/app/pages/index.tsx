import { useData, useRouter } from "@hamur/adapter-react"

export default function Home() {
  const { line } = useData<{ line: string }>()
  const router = useRouter()
  return (
    <main>
      <h1>{line}</h1>
      <button type="button" onClick={() => router.refresh()}>
        Refresh
      </button>
      <button type="button" onClick={() => router.navigate("/next")}>
        Next
      </button>
    </main>
  )
}
