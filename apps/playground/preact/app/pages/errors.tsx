import { useState } from "preact/hooks"
import { createError, showError } from "hamur/app"
import { ErrorBoundary, Link } from "@hamur/adapter-preact"

function Bomb() {
  const [armed, setArmed] = useState(false)
  if (armed) throw new Error("Bomb exploded")
  return (
    <button type="button" onClick={() => setArmed(true)}>
      Explode
    </button>
  )
}

export default function Errors() {
  return (
    <main>
      <h1>Errors</h1>
      <ErrorBoundary
        fallback={({ error, reset }) => (
          <div>
            <p>Caught: {error instanceof Error ? error.message : String(error)}</p>
            <button type="button" onClick={reset}>
              Reset
            </button>
          </div>
        )}
      >
        <Bomb />
      </ErrorBoundary>
      <button type="button" onClick={() => showError(createError({ status: 418, message: "Teapot" }))}>
        Show error
      </button>
      <nav>
        <Link to="/">Home</Link> <Link to={"/missing" as string}>Missing page</Link>
      </nav>
    </main>
  )
}
