import { useState } from "preact/hooks"

export default function PreactCounter({ start, label }: { start: number; label: string }) {
  const [count, setCount] = useState(start)
  return (
    <button type="button" id="preact-counter" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
