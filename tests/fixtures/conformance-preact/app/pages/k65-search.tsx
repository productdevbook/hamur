import { useRouter } from "@hamur/adapter-preact"

export default function K65Search() {
  const router = useRouter()
  return (
    <main>
      <h1>K65 search</h1>
      <input
        id="k65-q"
        onInput={(event) => void router.navigate(`/k65-search?q=${event.currentTarget.value}`, { replace: true })}
      />
    </main>
  )
}
