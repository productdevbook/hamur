import { lazy, Suspense, useEffect, useState } from "react"

// In the browser the module comes after the page's first update, so React renders the boundary again without its server HTML.
const Below = lazy(() =>
  typeof window === "undefined"
    ? import("../components/Below")
    : new Promise((resolve) => setTimeout(resolve, 500)).then(() => import("../components/Below")),
)

export default function Home() {
  const [started, setStarted] = useState(false)
  useEffect(() => setStarted(true), [])
  return (
    <main>
      <h1>{started ? "Started" : "Host"}</h1>
      <div style={{ height: "1600px" }} />
      <Suspense fallback={null}>
        <Below />
      </Suspense>
    </main>
  )
}
