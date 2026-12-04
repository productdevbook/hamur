import { ErrorBoundary, Link } from "@hamur/adapter-preact"

function Thrower(): never {
  throw new Error("Thrown during render")
}

export default function Boundary() {
  return (
    <main>
      <h1>Boundary</h1>
      <ErrorBoundary fallback={({ error }) => <p>Caught: {error instanceof Error ? error.message : String(error)}</p>}>
        <Thrower />
      </ErrorBoundary>
      <nav>
        <Link to="/">Home</Link>
      </nav>
    </main>
  )
}
