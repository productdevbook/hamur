import { createSignal } from "solid-js"
import { useHead, useRoute } from "@hamur/adapter-solid"

export default function Home() {
  const [count, setCount] = createSignal<number>(0)
  const route = useRoute()
  useHead({ title: "Home" })
  return (
    <main>
      <h1>solid-basic</h1>
      <p>Route: {route().path}</p>
      <button type="button" onClick={() => setCount(count() + 1)}>
        Count {count()}
      </button>
    </main>
  )
}
