import { useState } from "preact/hooks"
import { useHead, useRoute } from "@hamur/adapter-preact"

export default function Home() {
  const [count, setCount] = useState(0)
  const route = useRoute()
  useHead({ title: "Home" })
  return (
    <main>
      <h1>preact-basic</h1>
      <p>Route: {route.path}</p>
      <button type="button" onClick={() => setCount(count + 1)}>
        Count {count}
      </button>
    </main>
  )
}
