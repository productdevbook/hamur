import { useState } from "react"

export default function Eager({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <button type="button" id="eager" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
