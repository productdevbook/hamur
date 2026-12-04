import { createSignal } from "solid-js"
import { defineLazyHydrationComponent } from "@hamur/adapter-solid"

const Counter = defineLazyHydrationComponent("interaction", () => import("../components/LazyCounter"))
const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever"))

export default function LazyHydrationPage() {
  const [calls, setCalls] = createSignal(0)
  return (
    <main>
      <h1>Lazy hydration</h1>
      <p>{`hydrated-calls: ${calls()}`}</p>
      <Counter start={2} onHydrated={() => setCalls((value) => value + 1)} />
      <Never />
    </main>
  )
}
