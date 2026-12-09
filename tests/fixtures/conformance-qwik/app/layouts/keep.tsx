import { component$ } from "@qwik.dev/core"
import { ErrorBoundary, type ErrorBoundaryFallbackProps, Outlet } from "@hamur/adapter-qwik"

const Caught = component$((props: ErrorBoundaryFallbackProps) => <p>{`Layout caught: ${props.error.message}`}</p>)

export default component$(() => (
  <div>
    <header>Keep layout</header>
    <ErrorBoundary fallback={Caught}>
      <Outlet />
    </ErrorBoundary>
  </div>
))
