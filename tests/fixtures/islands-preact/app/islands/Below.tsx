import { useState } from "preact/hooks"

export default function Below({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <button type="button" id="below" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
