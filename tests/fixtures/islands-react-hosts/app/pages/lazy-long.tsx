import { lazy, Suspense } from "react"

const LazyVue = lazy(() => import("../components/LazyVue"))

const LINES = Array.from({ length: 300 }, (_, index) => `Line ${index + 1} of the text around the lazy island.`)

export default function LazyLong() {
  return (
    <main>
      <h1>Lazy long</h1>
      <Suspense fallback={<p>Loading</p>}>
        <LazyVue />
        {LINES.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Suspense>
      <p>After the boundary</p>
    </main>
  )
}
