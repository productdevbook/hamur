import { createSignal } from "solid-js"
import { ErrorBoundary, defineLazyHydrationComponent } from "@hamur/adapter-solid"

const Counter = defineLazyHydrationComponent("interaction", () => import("../components/LazyCounter"))
const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever"))
const Broken = defineLazyHydrationComponent("interaction", async () => {
  if (typeof document !== "undefined") throw new Error("offline")
  return import("../components/LazyCounter")
})

export default function LazyHydrationPage() {
  const [calls, setCalls] = createSignal(0)
  return (
    <main>
      <h1>Lazy hydration</h1>
      <p>{`hydrated-calls: ${calls()}`}</p>
      <Counter start={2} onHydrated={() => setCalls((value) => value + 1)} />
      <Never />
      <ErrorBoundary fallback={() => <p>Caught lazy import</p>}>
        <Broken start={9} />
      </ErrorBoundary>
    </main>
  )
}
