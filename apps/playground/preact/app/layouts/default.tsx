import type { ComponentChildren } from "preact"
import { useState } from "preact/hooks"
import { useHead } from "@hamur/adapter-preact"

export default function DefaultLayout({ children }: { children?: ComponentChildren }) {
  useHead({ title: "Layout" })
  const [count, setCount] = useState(0)
  return (
    <div>
      <header>
        <button type="button" onClick={() => setCount(count + 1)}>
          Layout count {count}
        </button>
      </header>
      {children}
    </div>
  )
}
