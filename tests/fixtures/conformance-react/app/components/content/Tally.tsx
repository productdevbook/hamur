import { useState } from "react"
import "./tally.css"

export default function Tally({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <button className="tally" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
