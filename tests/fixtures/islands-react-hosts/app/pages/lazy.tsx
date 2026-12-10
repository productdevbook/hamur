import { lazy, Suspense } from "react"

const LazyVue = lazy(() => import("../components/LazyVue"))

export default function Lazy() {
  return (
    <main>
      <h1>Lazy</h1>
      <Suspense fallback={<p>Loading</p>}>
        <LazyVue />
      </Suspense>
    </main>
  )
}
