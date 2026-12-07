import { component$, useSignal } from "@qwik.dev/core"
import { ErrorBoundary } from "@hamur/adapter-qwik"
import type { ErrorBoundaryFallbackProps } from "@hamur/adapter-qwik"
import { createError } from "hamur/app"

const Fallback = component$((props: ErrorBoundaryFallbackProps) => (
  <div>
    <p id="element-fallback">Fallback: {props.error.message}</p>
    <button type="button" id="element-reset" onClick$={() => props.reset()}>
      Reset
    </button>
  </div>
))

const Conflict = component$(() => {
  throw createError({ status: 409, message: "conflict in the render" })
})

const Clicker = component$(() => {
  const broken = useSignal(false)
  if (broken.value) throw new Error("thrown after a click")
  return (
    <button type="button" id="break" onClick$={() => (broken.value = true)}>
      Break
    </button>
  )
})

export default component$(() => (
  <main>
    <h1>Element page</h1>
    <ErrorBoundary fallback={Fallback}>
      <Conflict />
    </ErrorBoundary>
    <section id="clicker">
      <ErrorBoundary fallback={Fallback}>
        <Clicker />
      </ErrorBoundary>
    </section>
  </main>
))
