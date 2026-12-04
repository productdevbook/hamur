import { useState } from "react"

export default function Home() {
  const [count, setCount] = useState(0)
  return (
    <main>
      <h1>Benchmark app</h1>
      <p>A small React app with an index page, a data page and a layout.</p>
      <button type="button" onClick={() => setCount(count + 1)}>
        Count {count}
      </button>
    </main>
  )
}
