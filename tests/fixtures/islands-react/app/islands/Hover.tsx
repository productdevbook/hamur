import { useState } from "react"

export default function Hover({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <button type="button" id="hover" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
