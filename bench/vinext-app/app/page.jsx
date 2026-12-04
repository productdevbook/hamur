import Counter from "./counter.jsx"

export const dynamic = "force-dynamic"

export default function Home() {
  return (
    <main>
      <h1>Benchmark app</h1>
      <p>A small React app with an index page, a data page and a layout.</p>
      <Counter />
    </main>
  )
}
