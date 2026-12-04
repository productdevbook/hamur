import { createFileRoute } from "@tanstack/react-router"
import Counter from "../counter.jsx"

export const Route = createFileRoute("/")({ component: Home })

function Home() {
  return (
    <main>
      <h1>Benchmark app</h1>
      <p>A small React app with an index page, a data page and a layout.</p>
      <Counter />
    </main>
  )
}
