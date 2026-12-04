import { useState } from "preact/hooks"
import type { ComponentChildren } from "preact"

export default function Counter({ children }: { children?: ComponentChildren }) {
  const [count, setCount] = useState(0)
  return (
    <section>
      <button type="button" id="layout-count" onClick={() => setCount(count + 1)}>{`Layout count ${count}`}</button>
      {children}
    </section>
  )
}
