import { ErrorBoundary } from "@hamur/adapter-preact"

function Thrower(): never {
  throw new Error("kaboom")
}

export default function Boundary() {
  return (
    <main>
      <h1>Boundary</h1>
      <ErrorBoundary
        fallback={({ error }) => <p>{`Caught: ${error instanceof Error ? error.message : String(error)}`}</p>}
      >
        <Thrower />
      </ErrorBoundary>
    </main>
  )
}
