import { useState, type ReactNode } from "react"
import { useHead } from "@hamur/adapter-react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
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
