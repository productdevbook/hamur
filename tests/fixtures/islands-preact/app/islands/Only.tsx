import { useState } from "preact/hooks"

export default function Only({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <button type="button" id="only" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
