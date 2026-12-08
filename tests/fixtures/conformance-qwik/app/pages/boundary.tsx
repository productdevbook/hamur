import { component$ } from "@qwik.dev/core"
import { ErrorBoundary, type ErrorBoundaryFallbackProps } from "@hamur/adapter-qwik"

const Thrower = component$((): never => {
  throw new Error("kaboom")
})

const Caught = component$((props: ErrorBoundaryFallbackProps) => <p>{`Caught: ${props.error.message}`}</p>)

export default component$(() => (
  <main>
    <h1>Boundary</h1>
    <ErrorBoundary fallback={Caught}>
      <Thrower />
    </ErrorBoundary>
  </main>
))
