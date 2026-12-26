import { useState } from "react"
import { defineLazyHydrationComponent } from "@hamur/adapter-react"

const Counter = defineLazyHydrationComponent("interaction", () => import("../components/LazyCounter"))
const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever"))
const Empty = defineLazyHydrationComponent("never", async () => {
  if (typeof document !== "undefined") Object.assign(globalThis, { __lazyEmptyLoaded: true })
  return import("../components/LazyEmpty")
})

export default function LazyHydrationPage() {
  const [step, setStep] = useState(1)
  const [calls, setCalls] = useState(0)
  return (
    <main>
      <h1>Lazy hydration</h1>
      <p>{`hydrated-calls: ${calls}`}</p>
      <Counter start={2} onHydrated={() => setCalls((value) => value + step)} />
      <p>
        <button type="button" onClick={() => setStep(2)}>{`Step ${step}`}</button>
      </p>
      <Never />
      <Empty />
    </main>
  )
}
