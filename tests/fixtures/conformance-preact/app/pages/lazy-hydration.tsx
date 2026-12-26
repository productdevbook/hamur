import { useState } from "preact/hooks"
import { defineLazyHydrationComponent } from "@hamur/adapter-preact"

const Counter = defineLazyHydrationComponent("interaction", () => import("../components/LazyCounter"))
const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever"))
const Empty = defineLazyHydrationComponent("never", async () => {
  if (typeof document !== "undefined") Object.assign(globalThis, { __lazyEmptyLoaded: true })
  return import("../components/LazyEmpty")
})

export default function LazyHydrationPage() {
  const [calls, setCalls] = useState(0)
  return (
    <main>
      <h1>Lazy hydration</h1>
      <p>{`hydrated-calls: ${calls}`}</p>
      <Counter start={2} onHydrated={() => setCalls((value) => value + 1)} />
      <Never />
      <Empty />
    </main>
  )
}
