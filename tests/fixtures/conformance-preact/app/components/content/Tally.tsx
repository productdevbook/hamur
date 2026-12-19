import { useState } from "preact/hooks"
import "./tally.css"

export default function Tally({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <button class="tally" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
