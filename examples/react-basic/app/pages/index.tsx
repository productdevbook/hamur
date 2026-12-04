import { useState } from "react"
import { useHead, useRoute } from "@hamur/adapter-react"

export default function Home() {
  const [count, setCount] = useState(0)
  const route = useRoute()
  useHead({ title: "Home" })
  return (
    <main>
      <h1>react-basic</h1>
      <p>Route: {route.path}</p>
      <button type="button" onClick={() => setCount(count + 1)}>
        Count {count}
      </button>
    </main>
  )
}
