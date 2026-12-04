import { Suspense, use, useState } from "react"
import { ErrorBoundary } from "@hamur/adapter-react"

// Only the server fails, as a server-only data source would: the client must still show the server's fallback.
const load = () =>
  new Promise<string>((resolve, reject) =>
    setTimeout(() => (typeof document === "undefined" ? reject(new Error("late kaboom")) : resolve("Loaded")), 50),
  )

function Late({ promise }: { promise: Promise<string> }) {
  return <p>{use(promise)}</p>
}

export default function BoundaryLate() {
  const [promise] = useState(load)
  return (
    <main>
      <h1>Late boundary</h1>
      <ErrorBoundary
        fallback={({ error }) => <p>{`Caught: ${error instanceof Error ? error.message : String(error)}`}</p>}
      >
        <Suspense fallback={<p>Loading</p>}>
          <Late promise={promise} />
        </Suspense>
      </ErrorBoundary>
    </main>
  )
}
