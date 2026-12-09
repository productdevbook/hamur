import { component$ } from "@qwik.dev/core"
import { ErrorBoundary, type ErrorBoundaryFallbackProps, Link, useHead } from "@hamur/adapter-qwik"

const Leaker = component$((): never => {
  useHead({ meta: [{ name: "k32-leak" }] })
  throw new Error("kaboom")
})

const Caught = component$((props: ErrorBoundaryFallbackProps) => <p>{`Caught: ${props.error.message}`}</p>)

export default component$(() => (
  <main>
    <h1>Head boundary</h1>
    <ErrorBoundary fallback={Caught}>
      <Leaker />
    </ErrorBoundary>
    <Link to="/about">About</Link>
  </main>
))
