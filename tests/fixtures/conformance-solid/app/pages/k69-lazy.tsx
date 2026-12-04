import { createSignal } from "solid-js"
import { defineLazyHydrationComponent } from "@hamur/adapter-solid"

const Counter = defineLazyHydrationComponent("visible", () => import("../components/LazyCounter"))
const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever"))
const Data = defineLazyHydrationComponent("never", () => import("../components/LazyData"))

export default function K69Lazy() {
  const [calls, setCalls] = createSignal(0)
  return (
    <main>
      <h1>K69 lazy</h1>
      <p>{`hydrated-calls: ${calls()}`}</p>
      <div style={{ height: "3000px" }} />
      <Counter start={2} onHydrated={() => setCalls((value) => value + 1)} />
      <Never />
      <Data />
    </main>
  )
}
