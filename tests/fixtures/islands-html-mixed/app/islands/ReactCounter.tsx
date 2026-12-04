import { useState } from "react"

export default function ReactCounter({ start, label }: { start: number; label: string }) {
  const [count, setCount] = useState(start)
  return (
    <button type="button" id="react-counter" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
