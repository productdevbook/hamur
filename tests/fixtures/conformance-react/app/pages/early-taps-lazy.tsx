import { lazy, Suspense, useState } from "react"

const Part = lazy(() => import("../components/EarlyPart.tsx"))

/** Apart from the page: a state change of the component that renders a boundary makes React drop its server HTML. */
function First() {
  const [first, setFirst] = useState(0)
  return (
    <>
      <button id="first" type="button" onClick={() => setFirst((n) => n + 1)}>
        First
      </button>
      <p id="out">{`first: ${first}`}</p>
    </>
  )
}

export default function EarlyTapsLazyPage() {
  return (
    <main>
      <h1>Early taps lazy</h1>
      <First />
      <div dangerouslySetInnerHTML={{ __html: '<!--$--><button id="raw" type="button">Raw</button><!--/$-->' }} />
      <Suspense fallback={<p>Loading</p>}>
        <Part />
      </Suspense>
    </main>
  )
}
