import { useState } from "preact/hooks"

export default function Idle({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <button type="button" id="idle" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
