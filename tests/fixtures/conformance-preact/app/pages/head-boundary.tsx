import { ErrorBoundary, Link, useHead } from "@hamur/adapter-preact"

function Leaker(): never {
  useHead({ meta: [{ name: "k32-leak" }] })
  throw new Error("kaboom")
}

export default function HeadBoundary() {
  return (
    <main>
      <h1>Head boundary</h1>
      <ErrorBoundary
        fallback={({ error }) => <p>{`Caught: ${error instanceof Error ? error.message : String(error)}`}</p>}
      >
        <Leaker />
      </ErrorBoundary>
      <Link to="/about">About</Link>
    </main>
  )
}
