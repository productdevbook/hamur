import { component$ } from "@qwik.dev/core"
import { ErrorBoundary } from "@hamur/adapter-qwik"
import type { ErrorBoundaryFallbackProps } from "@hamur/adapter-qwik"
import { Throws } from "#app/components/throws.tsx"

const First = component$((props: ErrorBoundaryFallbackProps) => <p id="first">First: {props.error.message}</p>)
const Second = component$((props: ErrorBoundaryFallbackProps) => <p id="second">Second: {props.error.message}</p>)

export const meta = { scripts: false }

export default component$(() => (
  <main>
    <h1>Quiet siblings page</h1>
    <ErrorBoundary fallback={First}>
      <Throws message="first sibling" />
    </ErrorBoundary>
    <ErrorBoundary fallback={Second}>
      <Throws message="second sibling" />
    </ErrorBoundary>
    <p id="after">After the boundaries</p>
  </main>
))
