import { useState } from "preact/hooks"
import { lazy, Suspense } from "preact/compat"

const Part = lazy(() => import("../components/EarlyPart.tsx"))

export default function EarlyTapsLazyPage() {
  const [first, setFirst] = useState(0)
  return (
    <main>
      <h1>Early taps lazy</h1>
      <button id="first" type="button" onClick={() => setFirst((n) => n + 1)}>
        First
      </button>
      <p id="out">{`first: ${first}`}</p>
      <Suspense fallback={<p>Loading</p>}>
        <Part />
      </Suspense>
    </main>
  )
}
