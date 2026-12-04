import { useState } from "react"
import type { ReactNode } from "react"

export default function Counter({ children }: { children?: ReactNode }) {
  const [count, setCount] = useState(0)
  return (
    <section>
      <button type="button" id="layout-count" onClick={() => setCount(count + 1)}>{`Layout count ${count}`}</button>
      {children}
    </section>
  )
}
