import { useHydrated } from "@hamur/adapter-solid"

export default function HydratedPage() {
  const hydrated = useHydrated()
  return (
    <main>
      <h1>Hydrated</h1>
      <button disabled={!hydrated()}>Ready</button>
    </main>
  )
}
